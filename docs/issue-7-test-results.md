# Issue #7: Transcript privacy verification

## Evidence

- The privacy notice is rendered before the file picker and sample PDF link.
- Transcript parsing is client-side. The parser destroys its PDF.js loading task,
  removes its abort listener, and clears its application-owned input byte buffer
  in `finally`.
- The review UI retains only candidate course codes, supported course IDs,
  grades, and titles in memory. Discard and cancel clear the preview and abort
  active parsing.
- `CourseSelectionStore.addCourses` sends only deduplicated confirmed course
  IDs to the demo API. Partial failures are reported so remaining courses can
  be retried.
- `npm test -- --run tests/transcript.test.ts tests/courseSelectionStore.test.ts`
  — passed.
- `npm run build` — passed.

## Limitations

The app's backend stores confirmed course IDs for a shared demo student. There
is no account-level identity isolation, and this feature must not be used with
real student transcripts. The demo privacy notice and README disclose this scope.
