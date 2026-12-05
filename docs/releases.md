# Release engineering

Wordora has three channels in the design: development, staging, and production. This repository publishes the development channel as source. It does not publish desktop binaries.

## What a release must contain

Before a desktop file is an official Wordora release it has all of the following:

- A version.
- A release date.
- The package type and architecture.
- System requirements.
- Release notes.
- A checksum stored next to the file in `releases/manifest.json`.
- A signature. macOS builds are notarised. Windows builds are signed. Linux packages carry a checksum and, when the distribution supports it, a signature.

`releases/manifest.json` is the record the website reads. Every desktop target in the current file has `status: not-published`. The download pages therefore show the package and the reason, and they do not link to a file. Adding a URL without a checksum is a bug.

The web application is the release a person can run. It does not need a desktop install.

## Pipelines

`.github/workflows/ci.yml` installs dependencies, typechecks, tests, and builds the web app and the website on Ubuntu. That is the check for the code that exists.

`.github/workflows/desktop.yml` is manual. It exits without uploading an artefact. It will grow into Windows, macOS, and Linux packaging only when those builds are signed in a runner that holds the signing credentials. A pull request must not gain an unsigned EXE, MSI, DMG, PKG, AppImage, DEB, or RPM as a release asset.

## Definition of done

A platform or a format is not done because its page exists.

A production release is ready when these pass on the surfaces that release claims:

- Installation, for a desktop package that is actually published.
- Launch.
- Create a document.
- Edit a document.
- Import and export for each format the registry marks above `none`, with the compatibility report reviewed.
- Autosave.
- Offline open of a document already stored in the browser, and a cached shell after one online load.
- Rendering of the same fixture on the operating systems and browsers the release names.
- Security checks already in the suite: encrypted DOCX refused, macros not executed, agent manifests without secrets, remote connectors not called from the page.
- Update, once an update feed exists. There is no feed in this channel.

The format and platform tables in `docs/platforms.md` move only when those checks exist.
