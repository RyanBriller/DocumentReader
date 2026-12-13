"""Windows generic credential storage; no secrets in files, subprocesses, or logs."""
import sys

TARGET = 'RMFS.DocumentReader.OpenAI.APIKey'

class CredentialStoreError(Exception):
    pass

class WindowsCredentialStore:
    supported = sys.platform == 'win32'

    def __init__(self):
        if not self.supported:
            return
        import ctypes
        from ctypes import wintypes
        class Credential(ctypes.Structure):
            _fields_ = [('Flags', wintypes.DWORD), ('Type', wintypes.DWORD),
                        ('TargetName', wintypes.LPWSTR), ('Comment', wintypes.LPWSTR),
                        ('LastWritten', wintypes.FILETIME), ('CredentialBlobSize', wintypes.DWORD),
                        ('CredentialBlob', ctypes.POINTER(ctypes.c_ubyte)), ('Persist', wintypes.DWORD),
                        ('AttributeCount', wintypes.DWORD), ('Attributes', ctypes.c_void_p),
                        ('TargetAlias', wintypes.LPWSTR), ('UserName', wintypes.LPWSTR)]
        self.ctypes, self.Credential = ctypes, Credential
        self.dll = ctypes.WinDLL('Advapi32.dll', use_last_error=True)
        self.dll.CredWriteW.argtypes = [ctypes.POINTER(Credential), wintypes.DWORD]
        self.dll.CredWriteW.restype = wintypes.BOOL
        self.dll.CredReadW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD,
                                       ctypes.POINTER(ctypes.POINTER(Credential))]
        self.dll.CredReadW.restype = wintypes.BOOL
        self.dll.CredDeleteW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD]
        self.dll.CredDeleteW.restype = wintypes.BOOL
        self.dll.CredFree.argtypes = [ctypes.c_void_p]
        self.dll.CredFree.restype = None

    def load(self):
        if not self.supported:
            return ''
        c = self.ctypes
        pointer = c.POINTER(self.Credential)()
        if not self.dll.CredReadW(TARGET, 1, 0, c.byref(pointer)):
            if c.get_last_error() == 1168:  # ERROR_NOT_FOUND
                return ''
            raise CredentialStoreError('Windows could not unlock the saved API key. Reconnect it or check Credential Manager.')
        try:
            record = pointer.contents
            if not 0 < record.CredentialBlobSize <= 1024:
                raise CredentialStoreError('The saved API key is invalid. Forget it and reconnect.')
            value = c.string_at(record.CredentialBlob, record.CredentialBlobSize).decode('utf-8')
            if not value.startswith('sk-') or len(value) > 512 or any(ch.isspace() for ch in value):
                raise CredentialStoreError('The saved API key is invalid. Forget it and reconnect.')
            return value
        except UnicodeError:
            raise CredentialStoreError('The saved API key is invalid. Forget it and reconnect.') from None
        finally:
            self.dll.CredFree(pointer)

    def save(self, key):
        if not self.supported:
            raise CredentialStoreError('Remembering keys is supported on Windows only in this version.')
        c = self.ctypes
        raw = key.encode('utf-8')
        blob = (c.c_ubyte * len(raw)).from_buffer_copy(raw)
        record = self.Credential()
        record.Type = 1  # CRED_TYPE_GENERIC
        record.TargetName = TARGET
        record.UserName = 'OpenAI API key'
        record.Comment = 'RMFS Document Reader'
        record.CredentialBlobSize = len(raw)
        record.CredentialBlob = c.cast(blob, c.POINTER(c.c_ubyte))
        record.Persist = 2  # This Windows account, this computer; no roaming.
        try:
            if not self.dll.CredWriteW(c.byref(record), 0):
                raise CredentialStoreError('Windows could not save the API key. Try again or uncheck Remember on this computer.')
        finally:
            c.memset(blob, 0, len(raw))

    def delete(self):
        if not self.supported:
            return
        if not self.dll.CredDeleteW(TARGET, 1, 0) and self.ctypes.get_last_error() != 1168:
            raise CredentialStoreError('Windows could not remove the saved API key. Try again in Credential Manager.')

class MacCredentialStore:
    supported = sys.platform == 'darwin'
    name = 'macOS Keychain'

    def __init__(self):
        import ctypes as c
        self.c = c
        self.security = c.CDLL('/System/Library/Frameworks/Security.framework/Security')
        self.cf = c.CDLL('/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation')
        ptr = c.c_void_p
        for name, args, result in [
            ('CFDictionaryCreateMutable', [ptr,c.c_long,ptr,ptr],ptr),
            ('CFDictionarySetValue',[ptr,ptr,ptr],None),
            ('CFStringCreateWithCString',[ptr,c.c_char_p,c.c_uint32],ptr),
            ('CFDataCreate',[ptr,ptr,c.c_long],ptr),
            ('CFDataGetLength',[ptr],c.c_long),('CFDataGetBytePtr',[ptr],ptr),('CFRelease',[ptr],None)]:
            fn=getattr(self.cf,name);fn.argtypes=args;fn.restype=result
        for name,args in [('SecItemCopyMatching',[ptr,c.POINTER(ptr)]),('SecItemAdd',[ptr,c.POINTER(ptr)]),('SecItemUpdate',[ptr,ptr]),('SecItemDelete',[ptr])]:
            fn=getattr(self.security,name);fn.argtypes=args;fn.restype=c.c_int32

    def constant(self, name):
        library = self.cf if name.startswith('kCF') else self.security
        return self.c.c_void_p.in_dll(library,name).value

    def dictionary(self, values):
        c=self.c
        keys=c.addressof(c.c_byte.in_dll(self.cf,'kCFTypeDictionaryKeyCallBacks'))
        vals=c.addressof(c.c_byte.in_dll(self.cf,'kCFTypeDictionaryValueCallBacks'))
        result=self.cf.CFDictionaryCreateMutable(None,0,keys,vals)
        for key,value in values.items():
            owned=False
            if isinstance(value,str):
                pointer=self.cf.CFStringCreateWithCString(None,value.encode(),0x08000100);owned=True
            elif isinstance(value,bytes):
                pointer=self.cf.CFDataCreate(None,value,len(value));owned=True
            else:pointer=value
            self.cf.CFDictionarySetValue(result,self.constant(key),pointer)
            if owned:self.cf.CFRelease(pointer)
        return result

    def query(self):
        return {'kSecClass':self.constant('kSecClassGenericPassword'),
                'kSecAttrService':TARGET,'kSecAttrAccount':'OpenAI API key',
                'kSecAttrSynchronizable':self.constant('kCFBooleanFalse')}

    def check(self,status):
        if status:
            raise CredentialStoreError('macOS Keychain access failed. Unlock your login keychain or allow the helper access, then try again.')

    def load(self):
        query=self.dictionary(dict(self.query(),kSecReturnData=self.constant('kCFBooleanTrue'),kSecMatchLimit=self.constant('kSecMatchLimitOne')))
        result=self.c.c_void_p()
        try:
            status=self.security.SecItemCopyMatching(query,self.c.byref(result))
            if status == -25300:return ''
            self.check(status)
            length=self.cf.CFDataGetLength(result)
            if not 0<length<=1024:raise CredentialStoreError('The saved API key is invalid. Forget it and reconnect.')
            try:value=self.c.string_at(self.cf.CFDataGetBytePtr(result),length).decode('utf-8')
            except UnicodeError:raise CredentialStoreError('The saved API key is invalid. Forget it and reconnect.') from None
            if not value.startswith('sk-') or len(value)>512 or any(ch.isspace() for ch in value):
                raise CredentialStoreError('The saved API key is invalid. Forget it and reconnect.')
            return value
        finally:
            self.cf.CFRelease(query)
            if result.value:self.cf.CFRelease(result)

    def save(self,key):
        query=self.dictionary(self.query())
        attributes=self.dictionary({'kSecValueData':key.encode('utf-8')})
        try:
            status=self.security.SecItemUpdate(query,attributes)
            if status == -25300:
                item=self.dictionary(dict(self.query(),kSecValueData=key.encode('utf-8'),kSecAttrLabel='RMFS Document Reader API key'))
                try:status=self.security.SecItemAdd(item,None)
                finally:self.cf.CFRelease(item)
            self.check(status)
        finally:self.cf.CFRelease(query);self.cf.CFRelease(attributes)

    def delete(self):
        query=self.dictionary(self.query())
        try:
            status=self.security.SecItemDelete(query)
            if status != -25300:self.check(status)
        finally:self.cf.CFRelease(query)


def system_credential_store():
    if sys.platform == 'darwin':return MacCredentialStore()
    return WindowsCredentialStore()

WindowsCredentialStore.name = 'Windows Credential Manager'
