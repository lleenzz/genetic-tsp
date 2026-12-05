import React, { useState, useEffect, useCallback, useRef } from "react";
import ControlPanel from "./components/ControlPanel/ControlPanel";
import TSPVisualizer from "./components/TSPVisualizer/TSPVisualizer";
import AlgorithmHistory from "./components/AlgorithmHistory/AlgorithmHistory";
import EvolutionPanel from "./components/EvolutionPanel/EvolutionPanel";
import ControlIcon from "./assets/icons/ControlIcon";
import "./App.scss";

const DEFAULT_SETTINGS = { citiesCount: 25, populationSize: 200, generations: 200, mutationRate: 0.02, seed: 42, speedMs: 150 };

const packRoute = (route) => Uint8Array.from(route || []);

const packSnapshot = (data) => {
  const population = data.population || [];
  const cityCount = population[0]?.route?.length || data.best_route?.length || 0;
  const routes = new Uint8Array(population.length * cityCount);
  const lengths = new Float64Array(population.length);
  let bestIndex = 0;
  let bestLength = Infinity;

  population.forEach((individual, index) => {
    routes.set(individual.route, index * cityCount);
    lengths[index] = individual.length;
    if (individual.length < bestLength) {
      bestLength = individual.length;
      bestIndex = index;
    }
  });

  const sourceOperators = data.operators;
  const operators = sourceOperators ? {
    parent1: packRoute(sourceOperators.parent1),
    parent2: packRoute(sourceOperators.parent2),
    cut: sourceOperators.cut,
    child_before_mutation: packRoute(sourceOperators.child_before_mutation),
    child_after_mutation: packRoute(sourceOperators.child_after_mutation),
    swaps: Uint8Array.from((sourceOperators.swaps || []).flat()),
  } : null;

  return {
    generation: data.generation,
    populationSize: population.length,
    cityCount,
    routes,
    lengths,
    bestIndex,
    best_length: Number.isFinite(data.best_length) ? data.best_length : bestLength,
    mean_length: data.mean_length,
    operators,
  };
};

function App() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [cities, setCities] = useState([]);
  const [currentPath, setCurrentPath] = useState([]);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [view, setView] = useState("route");
  const [generationState, setGenerationState] = useState({});
  const [latestGeneration, setLatestGeneration] = useState(0);
  const [viewedGeneration, setViewedGeneration] = useState(0);
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);
  const [isFollowingLatest, setIsFollowingLatest] = useState(true);
  const [selectedIndividual, setSelectedIndividual] = useState(null);
  const [selectedRouteMode, setSelectedRouteMode] = useState(false);
  const [showingGlobalBest, setShowingGlobalBest] = useState(true);
  const [populationPage, setPopulationPage] = useState(0);
  const populationHistoryRef = useRef([]);
  const followLatestRef = useRef(true);
  const wsRef = useRef(null);
  const resetRef = useRef(false);
  const stepRef = useRef(false);

  const loadPreviewCities = useCallback(async (count, seed) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/cities?n=${count}&seed=${seed}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Не удалось загрузить города");
      setCities(data);
      setCurrentPath(data.map((_, index) => index));
    } catch (e) {
      setError(`Не удалось загрузить исходные города. Проверьте backend: ${e.message}`);
    }
  }, []);

  useEffect(() => {
    loadPreviewCities(settings.citiesCount, settings.seed);
  }, [settings.citiesCount, settings.seed, loadPreviewCities]);

  useEffect(() => () => wsRef.current?.close(), []);

  const handleSettingChange = (key, value) => setSettings((previous) => ({ ...previous, [key]: value }));
  const sendCommand = (action) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ action }));
  };

  const handleRun = () => {
    wsRef.current?.close();
    resetRef.current = false;
    stepRef.current = false;
    setError("");
    populationHistoryRef.current = [];
    followLatestRef.current = true;
    setLatestGeneration(0);
    setViewedGeneration(0);
    setSelectedSnapshot(null);
    setIsFollowingLatest(true);
    setGenerationState({});
    setSelectedIndividual(null);
    setSelectedRouteMode(false);
    setShowingGlobalBest(true);
    setPopulationPage(0);
    setStatus("connecting");
    setView("route");
    const ws = new WebSocket("ws://127.0.0.1:8000/ws/solve");
    wsRef.current = ws;
    ws.onopen = () => ws.send(JSON.stringify({
      n_cities: settings.citiesCount,
      pop_size: settings.populationSize,
      generations: settings.generations,
      mutation_rate: settings.mutationRate,
      seed: settings.seed,
      speed_ms: settings.speedMs,
    }));
    ws.onmessage = ({ data: raw }) => {
      let data;
      try { data = JSON.parse(raw); } catch { setError("Сервер прислал некорректный ответ."); return; }
      if (data.type === "error") {
        setError(data.message || "Не удалось запустить алгоритм.");
        setStatus("idle");
        ws.close();
        return;
      }
      if (data.type === "init" || data.type === "update" || data.type === "done") {
        const compactSnapshot = packSnapshot(data);
        populationHistoryRef.current[data.generation] = compactSnapshot;
        setLatestGeneration(data.generation);
        setGenerationState({
          generation: data.generation,
          global_best_length: data.global_best_length,
          compute_seconds: data.compute_seconds,
          history: data.history || [],
        });
        if (followLatestRef.current) {
          setViewedGeneration(data.generation);
          setSelectedSnapshot(compactSnapshot);
          setPopulationPage(0);
        }
        if (data.cities) setCities(data.cities);
        setCurrentPath(data.global_best_route || data.best_route || []);
        if (data.type === "done") setStatus("completed");
        else if (data.type === "update" && stepRef.current) {
          stepRef.current = false;
          setStatus("paused");
        } else setStatus("running");
      } else if (data.type === "paused") setStatus("paused");
      else if (data.type === "resumed") setStatus("running");
      else if (data.type === "reset") {
        resetRef.current = true;
        populationHistoryRef.current = [];
        followLatestRef.current = true;
        setLatestGeneration(0);
        setViewedGeneration(0);
        setSelectedSnapshot(null);
        setIsFollowingLatest(true);
        setGenerationState({});
        setSelectedIndividual(null);
        setSelectedRouteMode(false);
        setShowingGlobalBest(false);
        setPopulationPage(0);
        setStatus("idle");
      }
    };
    ws.onerror = () => setError("Ошибка соединения с backend. Проверьте, что сервер запущен.");
    ws.onclose = () => {
      if (resetRef.current) { setStatus("idle"); return; }
      setStatus((previous) => previous === "completed" ? previous : "idle");
    };
  };

  const handleReset = () => {
    resetRef.current = true;
    stepRef.current = false;
    sendCommand("reset");
    wsRef.current?.close();
    wsRef.current = null;
    setSettings(DEFAULT_SETTINGS);
    setStatus("idle");
    setError("");
    setGenerationState({});
    populationHistoryRef.current = [];
    followLatestRef.current = true;
    setLatestGeneration(0);
    setViewedGeneration(0);
    setSelectedSnapshot(null);
    setIsFollowingLatest(true);
    setSelectedIndividual(null);
    setSelectedRouteMode(false);
    setShowingGlobalBest(false);
    setPopulationPage(0);
    loadPreviewCities(DEFAULT_SETTINGS.citiesCount, DEFAULT_SETTINGS.seed);
    setView("route");
  };

  const chooseIndividual = (individual) => {
    const snapshot = populationHistoryRef.current[individual.generation];
    if (snapshot) {
      followLatestRef.current = false;
      setIsFollowingLatest(false);
      setViewedGeneration(individual.generation);
      setSelectedSnapshot(snapshot);
    }
    setSelectedRouteMode(false);
    setShowingGlobalBest(false);
    setSelectedIndividual(individual);
  };
  const showBestRoute = () => {
    const snapshot = populationHistoryRef.current[latestGeneration];
    if (snapshot) {
      followLatestRef.current = true;
      setIsFollowingLatest(true);
      setViewedGeneration(latestGeneration);
      setSelectedSnapshot(snapshot);
    }
    setSelectedIndividual(null);
    setSelectedRouteMode(false);
    setShowingGlobalBest(true);
    setView("route");
  };
  const showSelectedRoute = () => {
    setShowingGlobalBest(false);
    setSelectedRouteMode(true);
    setView("route");
  };
  const returnToIndividual = () => {
    setSelectedRouteMode(false);
    setView("generation");
  };
  const closeIndividual = () => {
    setSelectedIndividual(null);
    setSelectedRouteMode(false);
  };
  const selectGeneration = (generation) => {
    const nextGeneration = Math.max(0, Math.min(latestGeneration, Math.round(generation)));
    const snapshot = populationHistoryRef.current[nextGeneration];
    if (!snapshot) return;
    const followLatest = nextGeneration === latestGeneration;
    followLatestRef.current = followLatest;
    setIsFollowingLatest(followLatest);
    setViewedGeneration(nextGeneration);
    setSelectedSnapshot(snapshot);
    setSelectedIndividual(null);
    setSelectedRouteMode(false);
    setShowingGlobalBest(false);
    setPopulationPage(0);
  };
  const displayedPath = selectedRouteMode && selectedIndividual ? selectedIndividual.route : currentPath;

  const handleStep = () => {
    stepRef.current = true;
    sendCommand("step");
  };

  return (
    <div className="app-layout">
      <ControlPanel settings={settings} onChange={handleSettingChange} status={status}
        onRun={handleRun} onPause={() => sendCommand("pause")} onContinue={() => sendCommand("continue")}
        onStep={handleStep} onReset={handleReset} error={error} />
      <main className="app-main">
        <div className="app-stats">
          <h2 className="app-title">Визуализация генетического алгоритма</h2>
          <p className="app-subtitle">Решение задачи коммивояжёра (TSP)</p>
          <div className="app-stats__values">
            <h4>Поколение: <strong>{viewedGeneration} / {settings.generations}</strong></h4>
            <h4>Лучшая длина: <strong>{Number.isFinite(showingGlobalBest ? generationState.global_best_length : selectedSnapshot?.best_length)
              ? (showingGlobalBest ? generationState.global_best_length : selectedSnapshot.best_length).toFixed(2) : "—"}</strong></h4>
            {status === "completed" && <h4>Время вычислений: <strong>{Number(generationState.compute_seconds || 0).toFixed(3)} с</strong></h4>}
          </div>
        </div>
        <nav className="main-tabs" aria-label="Представление алгоритма">
          <button className={view === "route" ? "is-active" : ""} onClick={showBestRoute}>Маршрут</button>
          <button className={view === "generation" ? "is-active" : ""} onClick={() => {
            setShowingGlobalBest(false);
            setView("generation");
          }}>Популяция и операторы</button>
        </nav>
        <div className={`app-content app-content--${view}`}>
          {view === "route" ? <div className="app-visualizer">
            {selectedRouteMode && selectedIndividual && <button className="best-route-button" onClick={returnToIndividual}>
              <ControlIcon name="previous" /><span>Назад</span>
            </button>}
            <TSPVisualizer cities={cities} currentPath={displayedPath} width={800} height={600} />
          </div>
            : <EvolutionPanel snapshot={selectedSnapshot} latestGeneration={latestGeneration} viewedGeneration={viewedGeneration}
              isFollowingLatest={isFollowingLatest} onSelectGeneration={selectGeneration} onSelectRoute={chooseIndividual}
              selectedIndividual={selectedIndividual} onCloseIndividual={closeIndividual} onShowRoute={showSelectedRoute}
              page={populationPage} onPageChange={setPopulationPage} />}
        </div>
      </main>
      <AlgorithmHistory history={generationState.history || []} />
    </div>
  );
}

export default App;
