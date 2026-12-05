
import pytest
from backend import genetic_algorithm as ga


class FixedSample:
    """Возвращает заранее заданную выборку для детерминированных тестов."""

    def __init__(self, result):
        self.result = result

    def sample(self, population, k):
        assert k == len(self.result)
        return self.result


def test_distance():
    """Проверка вычисления евклидова расстояния."""
    a = (0, 0)
    b = (3, 4)

    assert ga.distance(a, b) == 5.0


def test_generate_cities_reproducibility():
    """Проверка повторяемости генерации городов."""
    cities1 = ga.generate_cities(n=10, seed=42)
    cities2 = ga.generate_cities(n=10, seed=42)

    assert cities1 == cities2
    assert len(cities1) == 10
    assert all(0 <= coordinate <= 100 for city in cities1 for coordinate in city)


def test_route_length():
    """Проверка длины замкнутого маршрута."""
    cities = [
        (0, 0),
        (1, 0),
        (1, 1),
        (0, 1)
    ]
    route = [0, 1, 2, 3]

    assert ga.route_length(route, cities) == pytest.approx(4.0)


def test_init_population():
    """Проверка создания начальной популяции."""
    population = ga.init_population(pop_size=20, n_cities=10)

    assert len(population) == 20

    for route in population:
        assert len(route) == 10
        assert sorted(route) == list(range(10))


def test_select():
    """Проверка выбора лучшей особи турнирной селекцией."""
    cities = [
        (0, 0),
        (1, 0),
        (1, 1),
        (0, 1)
    ]

    best_route = [0, 1, 2, 3]
    other_route1 = [0, 2, 1, 3]
    other_route2 = [0, 1, 3, 2]

    population = [other_route1, best_route, other_route2]

    selected = ga.select(
        population,
        cities,
        k=3,
        rng=FixedSample([other_route1, best_route, other_route2]),
    )

    assert selected == best_route


def test_crossover():
    """Проверка корректности потомка после скрещивания."""
    parent1 = [0, 1, 2, 3, 4, 5]
    parent2 = [5, 4, 3, 2, 1, 0]

    child = ga.crossover(parent1, parent2)

    assert len(child) == len(parent1)
    assert sorted(child) == list(range(6))


def test_crossover_preserves_parent_segment():
    """Проверка сохранения фрагмента первого родителя."""
    parent1 = [0, 1, 2, 3, 4, 5]
    parent2 = [5, 4, 3, 2, 1, 0]

    child = ga.crossover(parent1, parent2, rng=FixedSample([1, 3]))

    assert child[1:4] == parent1[1:4]


def test_swap_mutate_zero_rate():
    """Проверка отсутствия мутации при вероятности 0."""
    route = [0, 1, 2, 3, 4]

    mutated = ga.swap_mutate(route, mutation_rate=0)

    assert mutated == route
    assert mutated is not route
    assert route == [0, 1, 2, 3, 4]


def test_swap_mutate_preserves_cities():
    """Проверка сохранения всех городов после мутации."""
    route = [0, 1, 2, 3, 4, 5]

    mutated = ga.swap_mutate(route, mutation_rate=1.0)

    assert len(mutated) == len(route)
    assert sorted(mutated) == sorted(route)


def test_genetic_algorithm():
    """Проверка работы генетического алгоритма."""
    cities = ga.generate_cities(n=10, seed=42)

    best_route, best_length, history, route_history = (
        ga.genetic_algorithm(
            cities,
            pop_size=20,
            generations=15,
            mutation_rate=0.05,
            elite_size=2,
            tournament_k=3
        )
    )

    assert len(best_route) == 10
    assert sorted(best_route) == list(range(10))

    assert best_length > 0
    assert best_length == pytest.approx(
        ga.route_length(best_route, cities)
    )

    assert len(history) == 15
    assert len(route_history) == 15

    # Лучшее решение не должно ухудшаться с поколениями
    for i in range(1, len(history)):
        assert history[i] <= history[i - 1]

    for route in route_history:
        assert len(route) == 10
        assert sorted(route) == list(range(10))


def test_validate_parameters_rejects_invalid_values():
    invalid_cases = [
        (4, 20, 10, 0.1, 2, 3),
        (10, 5, 10, 0.1, 2, 3),
        (10, 19, 10, 0.1, 2, 3),
        (10, 20, 0, 0.1, 2, 3),
        (10, 20, 10, 1.1, 2, 3),
        (10, 20, 10, 0.1, 20, 3),
        (10, 20, 10, 0.1, 2, 21),
        (10, 20.0, 10, 0.1, 2, 3),
        (101, 20, 10, 0.1, 2, 3),
        (10, 1001, 10, 0.1, 2, 3),
        (10, 20, 1001, 0.1, 2, 3),
        (10, 20, 10, float("nan"), 2, 3),
        (10, 20, 10, float("inf"), 2, 3),
        (True, 20, 10, 0.1, 2, 3),
        (10, 20, True, 0.1, 2, 3),
        (10, 20, 10, True, 2, 3),
    ]
    for values in invalid_cases:
        with pytest.raises(ValueError):
            ga.validate_parameters(*values)


def test_validate_parameters_accepts_boundary_values():
    """Проверка допустимых минимумов и максимумов параметров."""
    ga.validate_parameters(5, 20, 1, 0, elite_size=0, tournament_k=2)
    ga.validate_parameters(100, 1000, 1000, 1, elite_size=999, tournament_k=1000)


def test_generation_step_preserves_population_and_routes():
    cities = ga.generate_cities(10, seed=7)
    algorithm = ga.GeneticAlgorithm(cities, pop_size=20, generations=4,
                                    elite_size=3, tournament_k=4, seed=7)
    state = algorithm.step()
    assert state["generation"] == 1
    assert len(state["population"]) == 20
    assert all(sorted(item["route"]) == list(range(10)) for item in state["population"])


def test_full_run_is_reproducible_with_same_seed():
    cities = ga.generate_cities(10, seed=11)
    first = ga.genetic_algorithm(cities, pop_size=20, generations=6,
                                 elite_size=2, tournament_k=3, seed=11)
    second = ga.genetic_algorithm(cities, pop_size=20, generations=6,
                                  elite_size=2, tournament_k=3, seed=11)
    assert first == second


def test_elitism_keeps_global_best_and_current_best_non_worsening():
    cities = ga.generate_cities(10, seed=17)
    algorithm = ga.GeneticAlgorithm(cities, pop_size=20, generations=5,
                                    elite_size=3, tournament_k=4, seed=17)
    previous_best = min(algorithm.lengths)
    for _ in range(5):
        expected_elites = [
            route[:]
            for _, route in sorted(zip(algorithm.lengths, algorithm.population), key=lambda item: item[0])[:3]
        ]
        state = algorithm.step()
        assert [item["route"] for item in state["population"][:3]] == expected_elites
        assert state["best_length"] <= previous_best
        assert state["global_best_length"] <= previous_best
        previous_best = state["best_length"]


def test_population_mean_is_computed_from_current_routes():
    cities = ga.generate_cities(8, seed=21)
    algorithm = ga.GeneticAlgorithm(cities, pop_size=20, generations=2,
                                    elite_size=2, tournament_k=3, seed=21)
    state = algorithm.step()
    expected = sum(item["length"] for item in state["population"]) / len(state["population"])
    assert state["mean_length"] == pytest.approx(expected)
    assert state["history"][-1]["mean"] == pytest.approx(expected)


def test_operator_trace_uses_actual_valid_parent_and_child_routes():
    cities = ga.generate_cities(10, seed=31)
    algorithm = ga.GeneticAlgorithm(cities, pop_size=20, generations=1,
                                    mutation_rate=0.5, elite_size=2,
                                    tournament_k=3, seed=31)
    state = algorithm.step()
    operators = state["operators"]
    expected = list(range(10))
    for route_name in ("parent1", "parent2", "child_before_mutation", "child_after_mutation"):
        assert sorted(operators[route_name]) == expected
    assert all(0 <= position < 10 for pair in operators["swaps"] for position in pair)
    left, right = operators["cut"]["left"], operators["cut"]["right"]
    assert operators["child_before_mutation"][left:right + 1] == operators["parent1"][left:right + 1]
    reconstructed_child = operators["child_before_mutation"][:]
    for first, second in operators["swaps"]:
        reconstructed_child[first], reconstructed_child[second] = (
            reconstructed_child[second], reconstructed_child[first]
        )
    assert reconstructed_child == operators["child_after_mutation"]


def test_step_mode_advances_one_generation_from_saved_state():
    cities = ga.generate_cities(8, seed=37)
    algorithm = ga.GeneticAlgorithm(cities, pop_size=20, generations=4,
                                    elite_size=2, tournament_k=3, seed=37)
    generator = algorithm.rng
    first = algorithm.step()
    assert first["generation"] == 1
    paused_snapshot = algorithm.snapshot()
    assert paused_snapshot["generation"] == 1
    assert algorithm.rng is generator
    second = algorithm.step()
    assert second["generation"] == 2
    assert algorithm.rng is generator
    assert len(algorithm.history) == 2
