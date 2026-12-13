# Verification

- Separate Chrome extension installed as RMFS Document Reader v0.1.0.
- Native Chrome UI verified the reader page, local helper connection, private API-key entry, disabled Read action before setup, document selector, preview/results layout.
- Nine tests passed, including PDF input validation and request formatting: request format/store:false, supported image validation, completed structured response parsing, refusal/incomplete/malformed output handling, mock extraction over local HTTP, origin/token/host rejection, invalid-image rejection before provider access, and no key in responses.
- Syntax checks passed for reader.js; server imported and executed successfully.
- No real OpenAI API request has run: an API key and document are still needed. Extraction quality on actual documents is unverified.
- No FSP permissions or record changes. No document images, extracted personal information, or API keys included in the package.

## PDF update v0.1.1

- Added PDF selection and Responses API file input alongside existing image support.
- Local tests and JavaScript syntax checks passed.
- Installed Chrome reload and PDF selection remain unverified: native controls returned a blank blue screenshot and a reload button without a usable frame.
- Helper restarted; reconnect the API key before extraction. No live PDF extraction has been performed.

## Crop preview v0.1.2

- Both supplied certificate pages produced padded document bounds; resulting front/back crops visually inspected.
- Synthetic crop checks passed: blank page, scanner borders/specks, padded card, and ambiguous multiple cards.
- PDF rendering and multi-image Responses request checks passed.
- All nine existing Python tests and JavaScript syntax checks passed.
- No OpenAI calls or FSP changes. Chrome was not opened; installed UI verification remains pending at the user's request. Helper restart and extension reload are needed.

- Crop detector now removes thin page-length scanner rules and groups nearby print patches. Regression for a card touching the scanner border passed. The original-page region of the supplied ID preview screenshot now isolates the ID; original uploaded ID file has not been tested.

## Multiple crops v0.1.3

- Supplied screenshot's original-page panel yields two regions: passport and smaller ID. This is a screenshot test, not a test of the underlying PDF.
- Detector tests cover separate large/small documents and non-overlapping padding on synthetic regions.
- UI logic checks pass for selection isolation, 90-degree rotation, drag-to-draw, and empty-selection rejection; JavaScript syntax checks pass.
- Manual dragging/resizing and appearance have not yet been verified in live Chrome. No external extraction calls made.

## Overlay v0.1.4

- FSP-only routing, successful insertion without opening a new tab, and failure/non-FSP fallback tests passed.
- Crop detection and UI logic tests passed after integration; JavaScript syntax checks passed.
- Live overlay insertion, layout, file selection, and close behavior remain unverified until the new tab-access permissions are enabled.

## Windows Credential Manager v0.1.5

- Added native CredWriteW/CredReadW/CredDeleteW integration for one named generic credential, persisted for the same Windows user on this computer.
- Fifteen Python tests pass. Fake-store HTTP tests cover save/restart restore, memory-only mode, forget, unauthorized forget rejection, invalid flags, load/save/delete failures, and no secret values in responses.
- No real credentials were saved, read, or deleted during development. Native Windows adapter remains unverified on Windows. An optional native smoke check is supplied.
- Added Windows launcher; Mac keeps memory-only behavior. Reload/restart required to activate the new helper and interface.

## v0.1.6

- 15 Python tests and crop, crop UI, overlay routing, and form attachment JavaScript checks pass.
- Native macOS Keychain save/read/update/delete verified with a disposable synthetic entry, then deleted.
- Chrome displayed the v0.1.6 reader and document-type selector. Updated helper restarted with Keychain support.
- Original-file attachment tests check exact file identity, change event, opt out, repeat protection, and refusal after the target form closes. No live FSP attachment or record was submitted; end-to-end FSP upload completion remains to be confirmed in user review. Unsupported form controls are reported for manual entry.

## v0.1.7

- Configured GPT-6.1 Terra (gpt-6.1-terra), retaining structured extraction and low reasoning.
- Added validated explicit FSP parent origin for the iframe bridge; fixes the no-referrer silent-return path. Missing reply now produces a visible timeout message.
- Added Auto Fill button on matching FSP document forms, opening the same reader without submitting. Added driver-license wording aliases and h4 heading support.
- Local tests pass for bridge origin validation, button insertion/deduplication, attachment safety, crop UI, background routing, and 15 helper tests. Chrome was confirmed loaded at 0.1.7; previously still loaded 0.1.5 background. Live form fill remains unverified.

## v0.1.8

- Photo ID markup supplied by user confirmed a div role=switch and ng-file-upload select button, with no file input nested in the modal.
- Added custom expiration switch support and US numeric date parsing. Output M/d/yyyy has no leading zeroes.
- Locate generated body-level ngf-select file input only when its copied attributes uniquely match the form’s uploader. Ambiguous inputs and existing queued attachments are preserved and reported. Uses ordinary file-input change event; no FSP API calls or Save click.
- Regression checks pass for switch activation, 01/12/2034 -> 1/12/2034, input/change/blur events, original-file identity, body-level input matching, duplicates, existing attachments, and crop UI. Live FSP acceptance still requires verification.

## v0.1.9

- User confirmed Passport was skipped because Drivers License was already selected; preserve-existing behavior retained with clearer actionable status.
- Close now hides the overlay and retains its iframe in page memory; reopening resumes the same document, crops, results, and edited values. Clear/page refresh still discard.
- Tests cover same-iframe retention across close/reopen and toolbar reinjection, with no duplicate frame. Photo ID and attachment regressions pass.

## v0.1.10

- Reader selects the uniquely open FSP Photo ID/pilot/medical form type on first open and cached reopen. Same-type reopen preserves results. A different form type resets incompatible extraction results and cancels any old request.
- Context and overlay-cache tests pass, including invalid hints and same-type preservation.

## v0.1.11

- Observed actual v0.1.9 reader status: fields filled, upload-control lookup unavailable or ambiguous.
- Replaced copied-attribute guessing with FSP Select File activation: capture the synchronously clicked native file input, prevent its picker, assign original File, dispatch change. Temporary listeners always removed. Cached input association avoids repeated select/reset operations. Existing queued attachments are checked before activating the button.
- Local regression checks pass for custom switch/dates, exact selected file input, chooser suppression, listener cleanup, repeat protection, and queued attachment preservation. Live upload acceptance remains unverified.

## v0.1.12

- Auto Fill passes its known form type explicitly; opening an existing reader independently resends the detected form type even if its cached resume callback predates type selection.
- Regression verifies context delivery with a legacy/no-op resume callback. Initial-type, cached-state, and form-button tests pass.

## v0.1.14

- User reported Chrome RESULT_CODE_KILLED_BADMESSAGE immediately after Fill all. Exact browser cause unconfirmed. Replaced transfer of original disk-backed File with ArrayBuffer bytes and a newly constructed in-memory File in the receiving context.
- Native FSP Select File captures its associated input and, upon trusted user selection, opens reader for review. No automatic OpenAI extraction or Fill all. Reconstructed original file is previewed with inferred form type, and reattachment starts disabled.
- File-wire tests verify exact binary contents/metadata and reject invalid sizes. Native selection tests verify association, no synthetic/repeated event loop, and closed-form refusal. Crop UI, context, cache, and Photo ID regressions pass. Live Chrome crash resolution and end-to-end native selection remain unverified.

## v0.1.15

- User supplied runtime error: undefined chrome.runtime.getURL. Added explicit invalidated-context detection and actionable in-form failure message.
- Toolbar reinjects complete form button/native selection integration, disconnects prior listeners/observer in the active context, replaces stale DOM buttons, and discards orphaned overlays from prior extension contexts.
- Existing preview path decodes data URLs locally; no fetch(data:) or CSP broadening added. Supplied CSP fetch errors do not match current reader path.
- Regression tests pass for invalidated runtime, button replacement and error display, cache reuse, native upload, routing, and crop UI. Browser automation lost the Chrome window during activation; loaded version and live recovery remain unconfirmed.

## v0.1.16

- Compared user-supplied medical and pilot form markup. Added Class/BasicMed label, first/second/third class aliases, DOB review/fill, and native FSP expiration calculation with prerequisites and existing-value protection. Medical certificate number intentionally omitted per user instruction.
- Pilot certificate-level aliases and Select2 category/rating handling use exact visible option matches and check resulting selected tokens. Unknown/unmatched terms are reported, not guessed.
- Local medical/pilot, Photo ID, crop UI, context and attachment tests pass. No live medical/pilot record saved; new mappings still need live form verification.

## v0.1.18

- Added instructor_certificate and rental_insurance to extraction schema, server request validation, review UI, form detection, Auto Fill, and native Select File integration.
- Mapped fields against user-supplied InstructorCert_FAAModal and InsuranceModal markup. Instructor multi-select uses exact visible option matches; only printed expiration is filled. Insurance agent fields remain null when unidentified.
- Added-form/instructor selection tests and 15 Python regression tests pass. Helper restarted. Live instructor/insurance form filling not yet verified; no FSP Save performed.

## v0.1.19

- Removed insurance agent name and phone from review/fill per user preference. Regression supplies nonempty extracted agent details and confirms neither is entered.
