# Screen-by-screen tests

These tests use the app like a person would: they click through each screen in
the admin view, the student view and the sign-up challenge. Every flow runs at
three sizes:

| Size    | Window       |
|---------|--------------|
| phone   | 390 × 844    |
| tablet  | 768 × 1024   |
| desktop | 1440 × 900   |

A test fails if:

- a button or step it needs is missing or doesn't work,
- the page crashes or logs an error,
- the page scrolls sideways, or a button or field is cut off at the edge.

Areas that are meant to scroll sideways, like the spaces row in Community, are
listed as layout notes in the report rather than failing.

## Run them

```sh
npm run test:screens                       # every flow at every size
npx playwright test --project=phone        # one size
npx playwright test e2e/student.spec.ts    # one file
npx playwright show-report e2e-report      # open the report with screenshots
```

A screenshot of every screen is saved to `e2e-screens/<size>/`, so a person
can flick through and see how each screen looks.

## Adding a screen

Add steps to the matching file (`admin`, `student` or `challenge`) and call
`checkScreen(page, testInfo, '<number>-<name>')` on each new screen.
Find buttons by the words on them (`getByRole('button', {name: 'Save'})`), so
the tests read like the steps a person takes.
