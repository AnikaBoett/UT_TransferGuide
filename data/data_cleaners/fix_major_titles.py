import json
from pathlib import Path

MAJORS_FILE = Path("data/majors.json")
BACKUP_FILE = Path("data/majors_backup.json")


def get_course_code(item):
    return item.get("code")


def get_title(item):
    return item.get("title", "").strip()


def set_title(item, title):
    item["title"] = title


def collect_course_entries(requirement):
    entries = []

    if requirement.get("type") == "course":
        entries.append(requirement)

    elif requirement.get("type") == "choose":
        for option in requirement.get("options", []):
            if option.get("code"):
                entries.append(option)

    elif requirement.get("type") == "group":
        for option in requirement.get("options", []):
            if option.get("type") == "course" and option.get("code"):
                entries.append(option)

            elif option.get("type") == "series":
                for course in option.get("courses", []):
                    if isinstance(course, dict) and course.get("code"):
                        entries.append(course)

    return entries


def main():
    if not MAJORS_FILE.exists():
        print(f"Could not find {MAJORS_FILE}")
        return

    majors = json.loads(MAJORS_FILE.read_text(encoding="utf-8"))

    # Backup first
    BACKUP_FILE.write_text(
        json.dumps(majors, indent=2),
        encoding="utf-8"
    )

    course_map = {}

    for major in majors:
        for section in major.get("sections", []):
            for req in section.get("requirements", []):
                for entry in collect_course_entries(req):
                    code = get_course_code(entry)

                    if code:
                        course_map.setdefault(code, []).append(entry)

    for code, entries in sorted(course_map.items()):
        existing_titles = sorted({
            get_title(entry)
            for entry in entries
            if get_title(entry)
        })

        missing_title = any(not get_title(entry) for entry in entries)
        mismatched_titles = len(existing_titles) > 1

        if not missing_title and not mismatched_titles:
            continue

        print("\n--------------------------------")
        print(f"Course code: {code}")

        if existing_titles:
            print("Existing title(s):")
            for title in existing_titles:
                print(f"  - {title}")
        else:
            print("Existing title(s): none")

        new_title = input("Enter correct title, or press Enter to skip: ").strip()

        if not new_title:
            print("Skipped.")
            continue

        for entry in entries:
            set_title(entry, new_title)

        print(f"Updated all {len(entries)} occurrence(s) of {code}.")

    MAJORS_FILE.write_text(
        json.dumps(majors, indent=2),
        encoding="utf-8"
    )

    print("\nDone!")
    print(f"Backup saved as: {BACKUP_FILE}")
    print(f"Updated file: {MAJORS_FILE}")


if __name__ == "__main__":
    main()