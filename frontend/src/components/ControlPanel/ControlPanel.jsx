import React, { useCallback, useRef, useState } from "react";
import SliderInput from "../SliderInput/SliderInput";
import Button from "../Button/Button";
import InfoIcon from "../../assets/icons/InfoIcon";
import ControlIcon from "../../assets/icons/ControlIcon";
import HelpModal from "../HelpModal/HelpModal";
import "./ControlPanel.scss";

const ControlPanel = ({ settings, onChange, status, onRun, onPause, onContinue, onStep, onReset, error }) => {
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const infoButtonRef = useRef(null);
  const locked = ["connecting", "running", "paused"].includes(status);
  const openHelp = () => setIsInfoOpen(true);
  const closeHelp = useCallback(() => setIsInfoOpen(false), []);

  return (
    <aside className="control-panel">
      <div className="panel-header">
        <div className="panel-header__title-row">
          <h2>Параметры</h2>
          <button
            ref={infoButtonRef}
            type="button"
            className="panel-info-button"
            onClick={openHelp}
            aria-label="Информация о генетическом алгоритме"
            aria-haspopup="dialog"
            aria-expanded={isInfoOpen}
            title="Информация"
          >
            <InfoIcon aria-hidden="true" />
          </button>
        </div>
        <p>Настройки генетического алгоритма</p>
      </div>
      <div className="panel-inputs">
        <SliderInput label="Количество городов" value={settings.citiesCount} onChange={(v) => onChange("citiesCount", v)} min={5} max={100} disabled={locked} />
        <SliderInput label="Размер популяции" value={settings.populationSize} onChange={(v) => onChange("populationSize", v)} min={20} max={1000} step={10} disabled={locked} />
        <SliderInput label="Количество поколений" value={settings.generations} onChange={(v) => onChange("generations", v)} min={1} max={1000} disabled={locked} />
        <SliderInput label="Вероятность мутации" value={settings.mutationRate} onChange={(v) => onChange("mutationRate", v)} min={0} max={1} step={0.01} disabled={locked} />
        <SliderInput label="Начальное значение (seed)" value={settings.seed} onChange={(v) => onChange("seed", v)} min={0} max={999999} disabled={locked} />
        <SliderInput label="Задержка визуализации, мс" value={settings.speedMs} onChange={(v) => onChange("speedMs", v)} min={0} max={1000} step={50} disabled={locked} />
      </div>
      {error && <div className="panel-error" role="alert">{error}</div>}
      <div className="panel-actions">
        <div className="panel-actions__buttons">
          {status === "running" || status === "connecting" ? <Button text="Пауза" icon={<ControlIcon name="pause" />} variant="btn-blue" onClick={onPause} /> : null}
          {status === "paused" ? <>
            <Button text="Продолжить" icon={<ControlIcon name="play" />} variant="btn-blue" onClick={onContinue} />
            <Button text="Следующее поколение" icon={<ControlIcon name="skip" />} variant="btn-outline" onClick={onStep} />
          </> : null}
          {!['running', 'connecting', 'paused'].includes(status) ? <Button text="Запустить" icon={<ControlIcon name="play" />} variant="btn-blue" onClick={onRun} /> : null}
          <Button text="Сбросить" icon={<ControlIcon name="reset" />} variant="btn-outline" onClick={onReset} />
        </div>
      </div>
      <HelpModal isOpen={isInfoOpen} onClose={closeHelp} returnFocusRef={infoButtonRef} />
    </aside>
  );
};

export default ControlPanel;
