# Security model

## Scope

Precarious is a static browser game. It has no backend, accounts or network
calls beyond loading its own assets.

## Trust boundaries

| Boundary | Control |
|----------|---------|
| Browser to assets | Same-origin static files |
| Storage | Browser-local settings |
| Network | No telemetry or third-party API |

## Data

No personal data is collected. Settings stay in the browser.

## Assets

Audio and visual assets are licensed under CC BY 4.0; see
`LICENSE-ASSETS.md`. Do not add third-party assets without compatible rights.

## Reporting

Open a private GitHub Security Advisory for vulnerabilities in Precarious.
