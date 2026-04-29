import json
from pathlib import Path

MAJORS_FILE = Path("data/majors.json")

def walk_requirements(majors):
    for major in majors:
        for section in major.get("sections", []):
            reqs = section.get("requirements", [])
            for i, req in enumerate(reqs):
                if req.get("type") == "category":
                    name = req.get("name", "")
                    if name.startswith("& ") or name.startswith("and "):
                        yield major, section, i, req

def main():
    majors = json.loads(MAJORS_FILE.read_text(encoding="utf-8"))

    for major, section, i, req in walk_requirements(majors):
        print("\n--- Possible broken lab/category row ---")
        print(f"Major: {major.get('major')}")
        print(f"Section: {section.get('name')}")
        print(f"Index: {i}")
        print(json.dumps(req, indent=2))

        if i > 0:
            print("\nPrevious requirement:")
            print(json.dumps(section["requirements"][i - 1], indent=2))

        if i + 1 < len(section["requirements"]):
            print("\nNext requirement:")
            print(json.dumps(section["requirements"][i + 1], indent=2))

if __name__ == "__main__":
    main()