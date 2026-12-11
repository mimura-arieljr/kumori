# kumori

kumori is an interactive learning site for cloud system design, reliability and architecture on AWS. Each lesson is an animated architecture diagram you step through, with "break it" buttons that show how the system fails and recovers. Every AWS fact in a lesson is sourced from AWS documentation.

## Develop

Requires Node 24 (see `.nvmrc`).

```bash
cd site
npm install
npm run dev     # local dev server
npm test        # unit tests
npm run build   # static site in site/dist
```
