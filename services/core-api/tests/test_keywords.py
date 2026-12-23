from app.keywords import matches, search_words


def in_name(q, name):
    return matches(search_words(q), name=name, details="")


def in_details(q, details):
    return matches(search_words(q), name="", details=details)


# The name: a word can be anywhere, like the search before SCRUM-169
def test_a_word_can_be_inside_a_name():
    assert in_name("ball", "Netball")
    assert in_name("chair", "Wheelchair rugby")


def test_the_start_of_a_name_word_matches():
    assert in_name("pot", "Pottery")


# Description, provider and tags: a word has to start a word
def test_a_word_matches_the_start_of_a_longer_word():
    assert in_details("swim", "Aqua swimming")


def test_a_word_inside_another_word_does_not_match():
    assert not in_details("swim", "Nonswimmers welcome")
    assert not in_details("art", "Hearty party")


def test_a_short_word_has_to_be_the_whole_word():
    assert not in_details("men", "Support for mental health")
    assert not in_details("art", "Gentle exercise for arthritis")
    assert not in_details("cars", "A break for carers")


def test_a_short_word_still_finds_its_plural():
    assert in_details("art", "Arts and crafts")
    assert in_details("bus", "Two buses stop outside")


def test_every_word_must_match():
    assert not in_details("art swim", "Art class")
    assert in_details("art swim", "Art and swim day")


def test_words_can_come_from_the_name_and_the_details():
    assert matches(
        search_words("clay beginners"), name="Clay club", details="For beginners"
    )


def test_capitals_are_ignored():
    assert in_details("ART", "art class")


def test_macrons_are_ignored_both_ways():
    assert in_details("mara kai", "Māra kai garden")
    assert in_details("Māra", "mara kai")


def test_plurals_and_singulars_find_each_other():
    assert in_details("walks", "Walk group")
    assert in_details("classes", "Art class")
    assert in_details("families", "Family day")
    assert in_details("family", "For families")
    assert in_name("parties", "Party games")


def test_a_plural_does_not_find_a_different_shorter_word():
    assert not in_details("notes", "Not suitable for beginners")
    assert not in_details("sites", "Sit and relax")
    assert not in_details("kites", "First aid kit provided")
    assert not in_details("not", "Bring your notes")


def test_plurals_that_add_es_find_the_singular():
    assert in_details("buses", "On a bus route")
    assert in_details("boxes", "Box making")
    assert in_details("lunches", "Lunch provided")
    assert in_details("dishes", "Cook a dish")
    assert in_details("potatoes", "Potato planting")


def test_an_apostrophe_does_not_leave_a_stray_letter():
    assert search_words("men's group") == ["mens", "group"]
    assert in_details("mens", "A men's shed")


def test_joining_and_filler_words_are_left_out():
    assert search_words("art and the craft") == ["art", "craft"]
    assert search_words("my art activities") == ["art"]


def test_punctuation_separates_words():
    assert search_words("art, craft!") == ["art", "craft"]


def test_no_words_matches_everything():
    assert search_words("  the  ") == []
    assert matches([], name="Anything", details="")
