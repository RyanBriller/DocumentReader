"""Optional native Windows check. Uses only a disposable synthetic credential."""
import sys
import uuid
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import credential_store

if sys.platform != 'win32':
    raise SystemExit('Run this check on Windows. No credentials were changed.')
credential_store.TARGET = 'RMFS.DocumentReader.Test.' + str(uuid.uuid4())
store = credential_store.WindowsCredentialStore()
try:
    assert store.load() == ''
    store.save('sk-synthetic-test-only')
    assert credential_store.WindowsCredentialStore().load() == 'sk-synthetic-test-only'
    store.delete()
    assert store.load() == ''
    print('Native Windows save/read/delete checks passed. No API calls made.')
finally:
    store.delete()
