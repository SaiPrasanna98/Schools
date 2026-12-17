from app.catalog_guard import family_facing_school, is_higher_education_name


def test_blocks_universities_and_keeps_boarding_colleges() -> None:
    assert is_higher_education_name("Harvard University")
    assert is_higher_education_name("Northern Virginia Community College")
    assert not is_higher_education_name("Chaminade College Preparatory School")
    assert not is_higher_education_name("Armand Hammer United World College of the American West")
    assert not is_higher_education_name("Girard College")
    assert not is_higher_education_name("Phillips Exeter Academy")
    assert not is_higher_education_name("New Mexico Military Institute")


def test_family_facing_hides_excluded_status() -> None:
    assert family_facing_school({"name": "Exeter", "status": "open"})
    assert not family_facing_school({"name": "Harvard University", "status": "open"})
    assert not family_facing_school({"name": "Exeter", "status": "day_only"})
    assert not family_facing_school({"name": "PSS Candidate", "status": "unknown"})
