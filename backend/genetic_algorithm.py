"""Генетический алгоритм для евклидовой задачи коммивояжёра."""

import math
import random
import time


def generate_cities(n=20, seed=42, rng=None):
    """Генерирует n городов на плоскости 100x100."""
    generator = rng if rng is not None else random.Random(seed)
    return [(generator.uniform(0, 100), generator.uniform(0, 100)) for _ in range(n)]


def distance(a, b):
    """Евклидово расстояние между двумя точками."""
    return math.hypot(a[0] - b[0], a[1] - b[1])


def route_length(route, cities):
    """Длина замкнутого тура; ребро от последнего города к первому включено."""
    return sum(distance(cities[route[i]], cities[route[i - 1]]) for i in range(len(route)))


def init_population(pop_size, n_cities, rng=None):
    """Создаёт популяцию из случайных перестановок городов."""
    generator = rng if rng is not None else random
    base = list(range(n_cities))
    return [generator.sample(base, n_cities) for _ in range(pop_size)]


def select(population, cities, k=5, rng=None):
    """Турнирная селекция: возвращает кратчайший маршрут из случайной группы."""
    generator = rng if rng is not None else random
    contestants = generator.sample(population, k)
    return min(contestants, key=lambda route: route_length(route, cities))


def crossover(parent1, parent2, rng=None, return_details=False):
    """Order Crossover (OX), сохраняющий по одному вхождению каждого города."""
    generator = rng if rng is not None else random
    n = len(parent1)
    if n < 2 or len(parent2) != n or set(parent1) != set(parent2):
        raise ValueError("Для OX нужны два маршрута из одинакового набора минимум двух городов")
    left, right = sorted(generator.sample(range(n), 2))
    child = [None] * n
    child[left:right + 1] = parent1[left:right + 1]
    fill = [city for city in parent2 if city not in child]
    fill_index = 0
    for index in range(n):
        if child[index] is None:
            child[index] = fill[fill_index]
            fill_index += 1
    if return_details:
        return child, {"left": left, "right": right}
    return child


def swap_mutate(route, mutation_rate, rng=None, return_details=False):
    """Обменивает гены; за один проход возможно несколько обменов."""
    generator = rng if rng is not None else random
    result = route[:]
    swaps = []
    for index in range(len(result)):
        if generator.random() < mutation_rate:
            other = generator.randrange(len(result))
            result[index], result[other] = result[other], result[index]
            swaps.append([index, other])
    if return_details:
        return result, swaps
    return result


class GeneticAlgorithm:
    """Состояние одного запуска; step() вычисляет ровно одно поколение."""

    def __init__(self, cities, pop_size=200, generations=200, mutation_rate=0.02,
                 elite_size=10, tournament_k=5, seed=42):
        validate_parameters(len(cities), pop_size, generations, mutation_rate, elite_size, tournament_k)
        self.cities = list(cities)
        self.pop_size = pop_size
        self.generations = generations
        self.mutation_rate = mutation_rate
        self.elite_size = elite_size
        self.tournament_k = tournament_k
        self.rng = random.Random(seed)
        started = time.perf_counter()
        self.population = init_population(pop_size, len(cities), self.rng)
        self.generation = 0
        self.lengths = [route_length(route, self.cities) for route in self.population]
        best_index = min(range(pop_size), key=self.lengths.__getitem__)
        self.best_route = self.population[best_index][:]
        self.best_length = self.lengths[best_index]
        self.history = []
        self.latest_operators = None
        self.compute_seconds = time.perf_counter() - started

    def step(self):
        """Вычисляет следующее поколение и возвращает первую реальную пару операторов."""
        if self.generation >= self.generations:
            return self.snapshot()
        started = time.perf_counter()
        ranked = sorted(zip(self.lengths, self.population), key=lambda item: item[0])
        new_population = [route[:] for _, route in ranked[:self.elite_size]]
        operator_example = None
        while len(new_population) < self.pop_size:
            parent1 = select(self.population, self.cities, self.tournament_k, self.rng)
            parent2 = select(self.population, self.cities, self.tournament_k, self.rng)
            child, cut = crossover(parent1, parent2, self.rng, return_details=True)
            before_mutation = child[:]
            child, swaps = swap_mutate(child, self.mutation_rate, self.rng, return_details=True)
            if operator_example is None:
                operator_example = {
                    "parent1": parent1[:], "parent2": parent2[:], "cut": cut,
                    "child_before_mutation": before_mutation,
                    "child_after_mutation": child[:], "swaps": swaps,
                }
            new_population.append(child)
        self.population = new_population
        self.lengths = [route_length(route, self.cities) for route in self.population]
        best_index = min(range(self.pop_size), key=self.lengths.__getitem__)
        generation_best = self.lengths[best_index]
        if generation_best < self.best_length:
            self.best_length = generation_best
            self.best_route = self.population[best_index][:]
        mean_length = sum(self.lengths) / self.pop_size
        self.generation += 1
        self.history.append({"generation": self.generation,
                             "best": generation_best, "global_best": self.best_length,
                             "mean": mean_length})
        self.latest_operators = operator_example
        self.compute_seconds += time.perf_counter() - started
        return self.snapshot()

    def snapshot(self):
        """Данные текущего поколения, включая все особи для постраничного просмотра."""
        best_index = min(range(len(self.lengths)), key=self.lengths.__getitem__)
        return {
            "generation": self.generation,
            "population": [
                {"route": route[:], "length": length}
                for route, length in zip(self.population, self.lengths)
            ],
            "best_length": min(self.lengths),
            "best_route": self.population[best_index][:],
            "global_best_length": self.best_length,
            "global_best_route": self.best_route[:],
            "mean_length": sum(self.lengths) / len(self.lengths),
            "history": self.history[:],
            "operators": self.latest_operators,
            "compute_seconds": self.compute_seconds,
        }


def validate_parameters(n_cities, pop_size, generations, mutation_rate,
                        elite_size=10, tournament_k=5):
    """Проверяет типы, диапазоны и связанные ограничения параметров запуска."""
    integer_values = {
        "Количество городов": (n_cities, 5, 100),
        "Размер популяции": (pop_size, 10, 1000),
        "Количество поколений": (generations, 1, 1000),
        "Размер элитной группы": (elite_size, 0, pop_size - 1 if isinstance(pop_size, int) else 0),
        "Размер турнира": (tournament_k, 2, pop_size if isinstance(pop_size, int) else 1),
    }
    for label, (value, minimum, maximum) in integer_values.items():
        if isinstance(value, bool) or not isinstance(value, int):
            raise ValueError(f"{label}: требуется целое число")
        if not minimum <= value <= maximum:
            raise ValueError(f"{label}: допустимый диапазон {minimum}–{maximum}")
    if isinstance(mutation_rate, bool) or not isinstance(mutation_rate, (int, float)):
        raise ValueError("Вероятность мутации должна быть числом")
    if not math.isfinite(mutation_rate) or not 0 <= mutation_rate <= 1:
        raise ValueError("Вероятность мутации должна быть в диапазоне от 0 до 1")


def genetic_algorithm(cities, pop_size=200, generations=200, mutation_rate=0.02,
                      elite_size=10, tournament_k=5, seed=42):
    """Полностью выполняет алгоритм; сохраняет совместимый формат результата."""
    algorithm = GeneticAlgorithm(cities, pop_size, generations, mutation_rate,
                                 elite_size, tournament_k, seed)
    route_history = []
    while algorithm.generation < generations:
        state = algorithm.step()
        route_history.append(state["best_route"])
    return algorithm.best_route, algorithm.best_length, [item["global_best"] for item in algorithm.history], route_history
