# Security

Please report a security problem in private: open the **Security** tab of this repository and choose **Report a vulnerability**. Do not open a public issue for it.

Say what you found, how to repeat it and which version you used. Only the newest version gets fixes.

## Good to know

- Projects can contain scripts. The studio runs a game in a sandboxed frame without network access and without access to the studio page, but still open project files only from people you trust.
- A downloaded game runs its scripts like any other web page.
- The local server (`npm run serve`) listens on `127.0.0.1` only. It is meant for your own computer, not for the internet.
