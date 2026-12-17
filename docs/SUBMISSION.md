# GitHub submission checklist

Before submission:

- [ ] Extract the project and run it on your own machine with MongoDB.
- [ ] Run npm test and npm run build; capture results.
- [ ] Complete 3–5 genuine Code0 activities in VS Code; document the exact outcomes in docs/CODE0_USAGE.md and summarize in README.
- [ ] Capture screenshots or a short recording of the application after your final changes, without showing secrets.
- [ ] Confirm git status does not include .env, node_modules, dist or private information.
- [ ] Create a new public GitHub repository named ResolveHub-MERN (no auto-generated README if pushing a local repository).
- [ ] Commit and push the code; verify the repository is public and the README renders.
- [ ] Optionally deploy the same-origin build to a Node hosting service with secure MongoDB credentials, and verify the live demo.
- [ ] Explain every major component and confirm the recording reflects real functionality.

From the extracted ResolveHub directory, after creating the empty public repository:

```bash
git init -b main
git add .
git commit -m "Build ResolveHub MERN ticket management application"
git remote add origin https://github.com/PBSR7/ResolveHub-MERN.git
git push -u origin main
```

Authenticate with GitHub through VS Code or GitHub CLI. Confirm the repository URL in your browser before submitting it. If the repository already exists, inspect it first and avoid overwriting unrelated content.

Do not represent pending Code0 activities as completed, and do not submit an unverified URL.
