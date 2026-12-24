# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- An error of Gladys right after the connection (restart, too many requests) no longer stops the integration, and a refused configuration read no longer forgets the controller address.

## [1.1.0] - 2026-12-02

### Added

- First version of the Uponor Smatrix integration, created from the Gladys JavaScript template.
- Local access to the Uponor Smatrix controller (no cloud): one Gladys device per thermostat, with temperature, humidity, target temperature (writable) and heating state.
- Scene triggers `heating_changed` and `thermostat_alarm`, scene actions `set_away_mode`, `set_target_temperature` and `refresh_thermostats`, and the `heating_overview` dashboard widget.
- Configuration action "Test the connection"; manifest texts and documentation in English, French, German and Spanish.

### Removed

- The demo devices, scene entries and weather example of the template.

### Changed

- Checked the SDK `@gladysassistant/integration-sdk`: it is already at its latest version (0.16.1).

[Unreleased]: https://github.com/gboulvin/gladys-uponor-smatrix/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-uponor-smatrix/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-uponor-smatrix/releases/tag/v1.1.0
