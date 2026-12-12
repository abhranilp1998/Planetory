# Contributing to Orbital Atlas

## Suggest a change

Open **Feedback** in the Explorer footer or the Deep Sky header. **Suggest a change** starts a [public GitHub issue](https://github.com/abhranilp1998/orbital-atlas/issues/new) with the current view filled in. Describe what you saw, what you expected and how to reproduce it. For a data correction, include the source, units and observation date where relevant.

For a private message, use the developer email in **Feedback**. For security issues, use [private vulnerability reporting](https://github.com/abhranilp1998/orbital-atlas/security/advisories/new). Keep credentials and personal details out of issues and pull requests.

## Propose an edit

1. Open the object in the atlas and choose **Feedback** → **Edit this entry**. Sign in to GitHub if prompted.
2. Find the object by name in the source file. Change its record and include the source of any new measurements.
3. Save the edit on a branch in your fork and open a pull request against `main`. Include the object name and a short explanation of the change.

## Test a contribution

Fork the repository and follow the [local setup](README.md#run-locally). Work in `dist/` for the site and in `tests/` for automated checks. Keep assets local. Include the creator, source URL and permission or license for any new imagery.

Use Node.js 24 or newer. If you changed an HTML import map, run `node scripts/update-policy.mjs` before testing.

```sh
node --test tests/*.test.mjs
```

For interface changes, check both Explorer and Deep Sky at narrow and wide widths and with keyboard navigation. Include the tested views and a screenshot in your pull request.
