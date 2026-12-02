# Uponor Smatrix

Control your Uponor Smatrix underfloor heating from Gladys Assistant, **locally**: room temperatures, humidity, target temperatures and heating state, with no account and no cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Uponor Smatrix** and click **Install**.
3. Wait for the container to start: the integration appears in the list.

## Configuration

Open the **Configuration** tab and enter the **Controller address**: the IP address (or host name) of your Uponor Smatrix controller on your home network, without `http://`. Give the controller a fixed IP address in your router so it never changes. Optionally change the refresh interval (60 seconds minimum). Save, then use **Test the connection**: it tells how many thermostats were found.

## Devices

Open **Discovery**: one device appears per thermostat (per room), named after the room on the controller. Each has the **Temperature**, **Humidity** (when the thermostat has the sensor), **Target temperature** (you can change it from Gladys) and **Heating** (valve open) features.

## Scenes and dashboards

**Triggers**

- **Heating started or stopped**: a room valve opened or closed. Variables: `heating`, `temperature`, `setpoint`.
- **Thermostat error**: a thermostat reports a fault (battery, sensor, radio, valve...). Variables: `status`, `temperature`.

**Actions**

- **Set the away mode**: turns the eco setback of every room on or off.
- **Set a target temperature**: sets one room's target temperature.
- **Refresh the thermostats**: reads the controller right now.

**Widget**: _Heating overview_ shows the room temperatures live, the mode, the away mode, the thermostats in error, and a button to toggle the away mode.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-uponor-smatrix/issues).
