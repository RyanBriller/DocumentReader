# RMFS Document Reader — v0.1.19

Chrome/Edge extension and local Python helper for reviewing document images with GPT-6.1 Terra and filling Flight Schedule Pro forms. Separate from RMFS Locate and the fuel reimbursement extension.

## Supported forms

| FSP form | Reviewed fields |
| --- | --- |
| Photo ID | ID type, number, printed expiration |
| Pilot Certificate | Certificate level/number, issue date, categories/ratings, limitations |
| Medical Certificate / BasicMed | Class, date of birth, examination date, limitations |
| Flight Instructor Certificate | Certificate number, issue date, printed expiration, instruction categories/ratings, limitations |
| Aircraft Rental Insurance | Provider, policy number, expiration |

Medical certificate number and insurance agent name/phone are intentionally not filled. BasicMed-specific supporting dates and eligibility questions require manual entry. Revoked/suspended status and temporary-certificate status require manual review. Missing or unclear source values remain blank.

## Installation

1. Download or clone this repository. Keep its folder in a stable location.
2. Install Python 3 and Poppler for PDF rendering. On the development Mac the helper can also locate Codex's bundled Poppler.
3. Run `Start.command` on macOS or `Start.cmd` on Windows. Keep the helper running.
4. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked**, and select the `extension` folder.
5. Open the reader and connect your OpenAI API key. API usage is billed separately from ChatGPT.

The helper listens only on `127.0.0.1:8766`. Starting it generates `extension/connection.json` with a local pairing token. That file is ignored by Git and must not be shared.

## Reading and filling

Open a supported FSP document form. Either use its **Select File** button or click **Auto Fill** to open the reader. Native file selection passes the same file into the reader and selects the form's document type. It does not send the document to OpenAI automatically.

Review the suggested crops, select the relevant document or front/back pair, and adjust or rotate as needed. Click **Read with GPT**, review/edit the extracted values, then click **Fill all**. Only checked crops are sent to OpenAI; the full original page is not included automatically.

Files selected through FSP start with reattachment unchecked to avoid duplicate selection. Files selected in the reader can be attached using **Attach original file**; that attaches the complete original file, not just its crops. FSP may start uploading when a file is selected. The extension never clicks **Save** or calls FSP's backend APIs directly.

Existing field values are preserved unless **Replace existing field values / file selection** is checked. Existing queued attachments are preserved and must be removed in FSP before replacement. Unsupported or unmatched dropdown values are reported for manual entry. Dates are entered in `M/D/YYYY` format without leading zeros.

For medical certificates, the reader can use FSP's own **Calculate Expiration Dates** control after the required class, birth date, and exam date are available. Existing expiration values are preserved unless replacement is enabled. Review the calculated dates before saving. The reader does not determine certificate validity or eligibility.

Closing the reader retains its file, crops, edited fields, and results in the current tab's memory. **Clear** or a page refresh discards them. Reopening on another form type clears incompatible results. Confirm the intended person and document before filling from cached results.

## API key storage and privacy

**Remember on this computer** uses macOS Keychain or Windows Credential Manager under your operating-system login. The credential name is `RMFS.DocumentReader.OpenAI.APIKey`. Keys are not written into extension files, browser storage, command-line arguments, or application logs. Other applications running as the same operating-system user may be able to access that user's credentials.

Unchecking Remember uses a key for the helper session only and removes any previously saved reader key. **Forget saved key / Disconnect** removes the stored reader credential and clears the active helper key. It does not revoke the API key at OpenAI.

PDF preview temporary files are removed after rendering. Results are not persisted to disk. Only **Read with GPT** sends selected document images to OpenAI; OpenAI retention policies apply. Requests use `store: false`. Documents may contain personal information: review which crops you send.

## Updating

Reload the extension after changing files. Click its Chrome/Edge toolbar icon on FSP to reconnect page controls after an extension reload. If needed, refresh FSP after preserving any unsaved work. Restart the Python helper when helper code changes.

## Validation

Run from this directory:

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
for test in tests/test_*.js; do node "$test" || exit 1; done
```

Tests use synthetic data. They cover extraction request/schema handling, credential persistence/error paths, cropping, form mappings, file transfer, reader lifecycle, and file-selection handoff. These checks are not a substitute for live FSP verification. Some advanced form mappings still need live verification; see `VERIFICATION.md` for the recorded limits.

Native macOS Keychain save/read/update/delete was checked with a disposable synthetic entry. Windows Credential Manager has not been exercised on Windows in this development session. `tests/windows_credential_smoke.py` provides an optional native Windows check using a disposable entry.
