# GitHub Pages releases

GitHub Pages publishes the root of `main` with `.nojekyll`. Keep a single `index.html`. Preserve the [shared address](https://jorkspace-a11y.github.io/kibarer-bidding-villa/?v=8) and relative asset paths. The root address without the query string serves the same page.

| Git tag | Snapshot |
| --- | --- |
| [v9-live](https://github.com/jorkspace-a11y/kibarer-bidding-villa/tree/v9-live) | Approved V9 release |
| [v8-live](https://github.com/jorkspace-a11y/kibarer-bidding-villa/tree/v8-live) | Last deployed tree before V9, commit `2f2ad44` |

## Publish and verify

1. Work on a short-lived branch. Update changed script and stylesheet cache keys in `index.html`. Keep exports, QA captures and private data outside the tracked tree.
2. Run the [local checks](../README.md#check-a-change). Confirm that the previous deployed commit has a rollback tag before publishing the reviewed change to `main`.
3. Check the [Pages deployment](https://github.com/jorkspace-a11y/kibarer-bidding-villa/actions) against the commit on `main`. Check the shared address and the root in a fresh browser, then reload. Confirm the HTML and linked scripts and styles match that commit.
4. Verify the villa order, photo viewer, forward and reverse scrolling, comparison, offer totals, navigation and footer at desktop and phone widths. Intercept the WhatsApp draft locally. Avoid sending a test lead to production.

## Restore V8

Start in a clean checkout. The following commands create a new restoration commit and keep later history intact. Review the diff before committing because this restores the entire tagged tree, including documentation.

```sh
git fetch origin --tags
git switch -c restore/v8 origin/main
git restore --source=v8-live --staged --worktree -- .
git diff --cached --stat
git diff --cached --exit-code v8-live --
```

The final check should show no differences from the tag. Run the tests from the restored README, commit the staged changes and merge the reviewed restoration into `main`. Repeat the deployment checks above. Keep the existing Pages source and public address.
