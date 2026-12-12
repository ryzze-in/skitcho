import { useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { CloseIcon, HelpIcon, LogoMark } from "./Icons";

export function HelpDialog() {
  const open = useAppStore((state) => state.showHelp);
  const setOpen = useAppStore((state) => state.setShowHelp);
  const appVersion = useAppStore((state) => state.appVersion);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;

  const link = (url: string) => {
    void window.skitcho?.openExternal(url);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div className="modal-head">
          <div className="modal-icon">
            <HelpIcon size={22} />
          </div>
          <div>
            <h2 id="help-title">Hilfe & Info</h2>
            <p>Skitcho {appVersion} · Brother Skitch PP1</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Hilfe schließen">
            <CloseIcon size={19} />
          </button>
        </div>

        <div className="help-body">
          <section>
            <h3>Schnellstart</h3>
            <ol className="number-list">
              <li>Skitch einschalten und die Bluetooth-Taste lange drücken, bis sie piept.</li>
              <li>In Skitcho „Mit Skitch verbinden“ wählen und das Gerät auswählen.</li>
              <li>Rahmen abnehmen und am Gerät die Accept-Taste drücken, wenn die Maschine aufstellt.</li>
              <li>Stickdatei öffnen, im Rahmen platzieren und übertragen.</li>
              <li>Rahmen prüfen lassen, dann am Gerät Start/Pause drücken.</li>
            </ol>
          </section>

          <section>
            <h3>Ausrichtung &amp; mehrere Designs</h3>
            <p>
              Über die Leiste unter dem Rahmen kannst du das ausgewählte Design horizontal oder
              vertikal spiegeln, mit dem Regler frei drehen und in 10-%-Schritten skalieren. Die
              Änderungen werden vor dem Senden in die Stickdaten eingerechnet. Mit{" "}
              <strong>Zurücksetzen</strong> gelangst du wieder zum Original.
            </p>
            <p>
              Über <strong>Designs hinzufügen</strong> oder Drag &amp; Drop lassen sich mehrere
              Dateien in einen Auftrag legen. Wähle ein Design im Streifen unter der Vorschau aus,
              ziehe es im Rahmen an die richtige Stelle oder nutze <strong>Anordnen</strong>. Mit
              den Pfeilen in der Fäden-Liste änderst du die Stickreihenfolge der Farben.
            </p>
            <p>
              PES/PEC und die PP1 verwenden +Y nach unten (wie SVG). Die Vorschau folgt dieser
              Konvention und stimmt damit mit der Sticksoftware überein.
            </p>
          </section>

          <section>
            <h3>Unterstützte Dateien</h3>
            <p>
              PES und PEC sind die besten Formate für die Skitch. DST, EXP und JEF werden ebenfalls
              gelesen. PHX/PHC wird nicht unterstützt – bitte als PES exportieren. Vor dem Senden
              wandelt Skitcho die Stiche in das interne PEN-Format der PP1 um.
            </p>
          </section>

          <section>
            <h3>Pausieren</h3>
            <p>
              Die Skitch pausiert aus Sicherheitsgründen ausschließlich über ihre physische
              Start/Pause-Taste. Skitcho erkennt die Pause, zeigt die Position an und kann danach
              wieder „Weitersticken“ vorbereiten. Ein Fern-Stopp über Bluetooth ist im Protokoll
              nicht vorgesehen.
            </p>
          </section>

          <section>
            <h3>Fehlerdiagnose</h3>
            <p>
              Die PP1 überträgt nur einen Fehlercode, keinen Freitext und keine Sensorursache.
              Skitcho ergänzt deshalb mögliche Ursachen, den Zeitpunkt, die Stichnummer, den
              aktiven Faden, die Nadelposition, Firmware und die Rohbytes des Status.
            </p>
            <p>
              Über <strong>Details &amp; Diagnose</strong> im Fehlerdialog siehst du den
              Sitzungsverlauf und kannst einen Diagnosebericht in die Zwischenablage kopieren.
              Der Button <strong>Vom Gerät lesen</strong> fragt experimentell das
              Fehlerprotokoll-Kommando <code>0x1301</code> ab; das Antwortformat ist nicht
              offiziell dokumentiert.
            </p>
          </section>

          <section>
            <h3>Stichposition korrigieren</h3>
            <p>
              Wenn die Maschine pausiert oder unterbrochen ist, erscheint im Monitor die Karte
              <strong>Stichposition korrigieren</strong>. Damit kannst du 5, 10 oder 100 Stiche
              vor- oder zurückspringen, zum Beispiel um eine Fehlstelle zu übersticken. Der neue
              Stichindex wird vor dem Weitersticken an die Maschine gesendet.
            </p>
          </section>

          <section>
            <h3>Wenn etwas nicht klappt</h3>
            <ul className="bullet-list">
              <li>Die Skitch spricht immer nur mit einer App: Artspira auf Handy/Tablet schließen.</li>
              <li>Keine Antwort? Gerät in den Windows-Bluetooth-Einstellungen entfernen, lange Bluetooth-Taste drücken und neu koppeln.</li>
              <li>Bluetooth am PC einschalten und die Skitch in Reichweite bringen.</li>
              <li>Fehler werden direkt aus der Maschine gelesen und mit Lösungshinweisen angezeigt.</li>
            </ul>
          </section>

          <section>
            <h3>Über Skitcho</h3>
            <div className="about-box">
              <LogoMark size={34} />
              <div>
                <strong>skitcho</strong>
                <span>Freie Windows-Steuerung für die Brother Skitch PP1. Ohne Artspira, ohne Konto.</span>
              </div>
            </div>
            <p className="credits">
              Das Bluetooth-Protokoll der PP1 wurde von{" "}
              <button type="button" className="link" onClick={() => link("https://github.com/jhbruhn/respira")}>
                Respira
              </button>{" "}
              und{" "}
              <button type="button" className="link" onClick={() => link("https://github.com/simpsoka/zigzag")}>
                ZigZag
              </button>{" "}
              reverse-engineered. Beide Projekte stehen unter Apache-2.0. PES/PEC-Dekodierung basiert
              auf pyembroidery (MIT, Tatarize). Skitcho ist ein unabhängiges Projekt und nicht mit
              Brother verbunden.
            </p>
          </section>
        </div>

        <div className="modal-foot">
          <span className="fineprint">Apache-2.0 · ryzze.in</span>
          <button type="button" className="btn btn-soft" onClick={() => setOpen(false)}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}
