import { useRef, useState } from "preact/hooks";
import { version } from "../../package.json";
import { settings } from "../store";
import { Settings as SettingsValues } from "../types";

const Footer = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draftSettings, setDraftSettings] = useState<SettingsValues>(
    settings.value,
  );

  const onOpenSettings = () => {
    if (!dialogRef.current?.open) {
      setDraftSettings({ ...settings.value });
      dialogRef.current?.showModal();
    }
  };

  const saveSettings = () => {
    window.localStorage.setItem("settings", JSON.stringify(draftSettings));
    settings.value = { ...draftSettings };
    dialogRef.current?.close();
  };

  console.log(draftSettings);

  return (
    <footer className="version-footer">
      <span>Flight tracker version {version}</span>
      <button type="button" className="settings-btn" onClick={onOpenSettings}>
        <span aria-hidden="true">⚙</span> Settings
      </button>
      <dialog
        ref={dialogRef}
        className="settings-dialog"
        aria-labelledby="settings-dialog-title"
      >
        <h2 id="settings-dialog-title">Settings</h2>
        <div className="settings-options">
          <label htmlFor="speed-units">
            Speed units
            <select
              id="speed-units"
              value={draftSettings.spUnits}
              onChange={(event) => {
                const spUnits = event.currentTarget
                  .value as SettingsValues["spUnits"];
                setDraftSettings((current) => ({ ...current, spUnits }));
              }}
            >
              <option value="mph">Miles per hour (mph)</option>
              <option value="kts">Knots (kts)</option>
              <option value="kph">km per hour (kph)</option>
            </select>
          </label>
          <label htmlFor="distance-units">
            Distance units
            <select
              id="distance-units"
              value={draftSettings.dxUnits}
              onChange={(event) => {
                const dxUnits = event.currentTarget
                  .value as SettingsValues["dxUnits"];
                setDraftSettings((current) => ({ ...current, dxUnits }));
              }}
            >
              <option value="mi">Miles (mi)</option>
              <option value="nm">Nautical miles (nm)</option>
              <option value="km">Kilometers (km)</option>
            </select>
          </label>
          <label htmlFor="altitude-units">
            Altitude units
            <select
              id="altitude-units"
              value={draftSettings.altUnits}
              onChange={(event) => {
                const altUnits = event.currentTarget
                  .value as SettingsValues["altUnits"];
                setDraftSettings((current) => ({ ...current, altUnits }));
              }}
            >
              <option value="ft">Feet (ft)</option>
              <option value="m">Meters (m)</option>
            </select>
          </label>
          <label htmlFor="altitude-units">
            Rate units
            <select
              id="rate-units"
              value={draftSettings.rateUnits}
              onChange={(event) => {
                const rateUnits = event.currentTarget
                  .value as SettingsValues["rateUnits"];
                setDraftSettings((current) => ({ ...current, rateUnits }));
              }}
            >
              <option value="ft/s">Feet per sec (f/s)</option>
              <option value="m/s">Meters per sec (m/s)</option>
            </select>
          </label>
          <label htmlFor="airport-code">
            Airport code
            <select
              id="airport-code"
              value={draftSettings.airportCode}
              onChange={(event) => {
                const airportCode = event.currentTarget
                  .value as SettingsValues["airportCode"];
                setDraftSettings((current) => ({ ...current, airportCode }));
              }}
            >
              <option value="iata">IATA</option>
              <option value="icao">ICAO</option>
            </select>
          </label>
        </div>
        <div className="settings-dialog-actions">
          <button
            type="button"
            className="settings-btn"
            onClick={() => dialogRef.current?.close()}
          >
            Close
          </button>
          <button type="button" className="settings-btn" onClick={saveSettings}>
            Save
          </button>
        </div>
      </dialog>
    </footer>
  );
};

export default Footer;
