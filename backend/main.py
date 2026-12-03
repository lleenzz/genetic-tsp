"""FastAPI WebSocket API для пошагового запуска генетического алгоритма."""

import asyncio
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from genetic_algorithm import GeneticAlgorithm, generate_cities, validate_parameters


app = FastAPI(title="TSP Genetic Algorithm WebSocket API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def validate_request(data):
    if not isinstance(data, dict):
        raise ValueError("Ожидался объект с параметрами запуска")
    n = data.get("n_cities", 25)
    population = data.get("pop_size", 200)
    generations = data.get("generations", 200)
    mutation = data.get("mutation_rate", 0.02)
    elite = data.get("elite_size", 10)
    tournament = data.get("tournament_k", 5)
    seed = data.get("seed", 42)
    speed = data.get("speed_ms", 150)
    validate_parameters(n, population, generations, mutation, elite, tournament)
    if isinstance(seed, bool) or not isinstance(seed, int):
        raise ValueError("Seed должен быть целым числом")
    if isinstance(speed, bool) or not isinstance(speed, int) or not 0 <= speed <= 2000:
        raise ValueError("Скорость показа должна быть целым числом от 0 до 2000 мс")
    return n, population, generations, mutation, elite, tournament, seed, speed


@app.get("/api/cities")
async def preview_cities(n: int = 25, seed: int = 42):
    """Возвращает тот же детерминированный набор точек, что использует запуск."""
    try:
        validate_parameters(n, 10, 1, 0.02, 0, 2)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if isinstance(seed, bool):
        raise HTTPException(status_code=422, detail="Seed должен быть целым числом")
    return [{"id": index, "x": x, "y": y}
            for index, (x, y) in enumerate(generate_cities(n, seed))]


@app.websocket("/ws/solve")
async def websocket_solve_tsp(websocket: WebSocket):
    await websocket.accept()
    try:
        data = await websocket.receive_json()
        try:
            n, pop_size, generations, mutation, elite, tournament, seed, speed = validate_request(data)
            cities = generate_cities(n, seed)
            algorithm = GeneticAlgorithm(cities, pop_size, generations, mutation,
                                         elite, tournament, seed)
        except (ValueError, TypeError) as error:
            await websocket.send_json({"type": "error", "message": str(error)})
            return

        cities_payload = [{"id": index, "x": x, "y": y}
                          for index, (x, y) in enumerate(cities)]
        initial = algorithm.snapshot()
        await websocket.send_json({"type": "init", "cities": cities_payload, **initial})
        running = True

        while algorithm.generation < generations:
            if running:
                state = algorithm.step()
                message_type = "done" if algorithm.generation == generations else "update"
                await websocket.send_json({"type": message_type, **state})
                if message_type == "done":
                    break
                timeout = max(speed / 1000, 0.01)
                try:
                    command = await asyncio.wait_for(websocket.receive_json(), timeout=timeout)
                except asyncio.TimeoutError:
                    continue
            else:
                command = await websocket.receive_json()

            action = command.get("action") if isinstance(command, dict) else None
            if action == "pause":
                running = False
                await websocket.send_json({"type": "paused", "generation": algorithm.generation})
            elif action == "continue":
                running = True
                await websocket.send_json({"type": "resumed", "generation": algorithm.generation})
            elif action == "step" and not running:
                state = algorithm.step()
                message_type = "done" if algorithm.generation == generations else "update"
                await websocket.send_json({"type": message_type, **state})
                if message_type == "done":
                    break
            elif action == "reset":
                await websocket.send_json({"type": "reset"})
                break
    except WebSocketDisconnect:
        return
