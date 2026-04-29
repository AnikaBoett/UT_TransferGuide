import re
import json

# ----------------------------
# CONFIG
# ----------------------------
INPUT_FILE = "geneds.txt"
OUTPUT_FILE = "gen_ed_categories.json"

# ----------------------------
# HELPERS
# ----------------------------
def normalize_category_name(raw_name: str) -> str:
    """Convert category title to a cleaner display name."""
    name = raw_name.strip().title()

    replacements = {
        "And": "&",
        "Humanities": "Humanities",
        "Sciences": "Sciences",
    }

    words = name.split()
    words = [replacements.get(w, w) for w in words]
    return " ".join(words)


def extract_header_parts(line: str):
    """
    Example:
    SOCIAL & BEHAVIORAL SCIENCES (SS, GC)

    Returns:
    {
        "category_id": "SS",
        "name": "Social & Behavioral Sciences",
        "label": "SOCIAL & BEHAVIORAL SCIENCES (SS, GC)"
    }
    """
    match = re.match(r"^(.*?)\s*\((.*?)\)\s*$", line)
    if not match:
        return None

    raw_name = match.group(1).strip()
    paren_text = match.group(2).strip()

    tags = [tag.strip() for tag in paren_text.split(",")]
    category_id = tags[0] if tags else raw_name.upper().replace(" ", "_")

    return {
        "category_id": category_id,
        "name": normalize_category_name(raw_name),
        "label": line.strip()
    }


def is_probable_header(line: str) -> bool:
    """
    Detect category headers like:
    SOCIAL & BEHAVIORAL SCIENCES (SS, GC)
    FINE ARTS (FA)
    """
    if line in ("Course List", "Code", "Title", "Hours", "Code Title Hours"):
        return False

    # Mostly uppercase text followed by parentheses
    return bool(re.match(r"^[A-Z0-9\s/&,\-]+\(.*\)\s*$", line))


def is_course_code(line: str) -> bool:
    """Detect course codes like ANTH 1010 or ACCT 4950R."""
    return bool(re.match(r"^[A-Z]{3,4}\s\d{4}[A-Z]?$", line.strip()))


def is_instruction_line(line: str) -> bool:
    lowered = line.lower()
    return (
        lowered.startswith("complete one") or
        lowered.startswith("choose one") or
        lowered.startswith("pick one") or
        lowered.startswith("take one") or
        lowered.startswith("complete ") or
        lowered.startswith("choose ") or
        lowered.startswith("pick ")
    )


def extract_hours_from_instruction(line: str):
    match = re.search(r"(\d+(?:-\d+)?)\s*$", line.strip())
    return match.group(1) if match else None


def clean_title(line: str) -> str:
    return re.sub(r"\s+", " ", line).strip()


# ----------------------------
# READ INPUT
# ----------------------------
with open(INPUT_FILE, "r", encoding="utf-8") as f:
    lines = [line.strip() for line in f if line.strip()]

# ----------------------------
# PARSE
# ----------------------------
geneds = {}
current_category = None
pending_hours = None
i = 0

while i < len(lines):
    line = lines[i]

    # ----------------------------
    # New category header
    # ----------------------------
    if is_probable_header(line):
        header = extract_header_parts(line)
        if header:
            current_category = {
                "name": header["name"],
                "label": header["label"],
                "hours": None,
                "courses": []
            }
            geneds[header["category_id"]] = current_category
        i += 1
        continue

    # Skip if no active category
    if current_category is None:
        i += 1
        continue

    # ----------------------------
    # Ignore table headers
    # ----------------------------
    if line in ("Course List", "Code", "Title", "Hours", "Code Title Hours"):
        i += 1
        continue

    # ----------------------------
    # Instruction lines like:
    # Complete one of the following: 3
    # ----------------------------
    if is_instruction_line(line):
        instr_hours = extract_hours_from_instruction(line)
        if instr_hours and current_category["hours"] is None:
            current_category["hours"] = instr_hours
        pending_hours = instr_hours
        i += 1
        continue

    # ----------------------------
    # Course code line
    # Example:
    # ANTH 1010
    # next line = title
    # ----------------------------
    if is_course_code(line):
        code = line

        title = ""
        hours = None

        # Next line may be title
        if i + 1 < len(lines):
            next_line = lines[i + 1]

            if (
                not is_course_code(next_line)
                and not is_probable_header(next_line)
                and next_line not in ("Course List", "Code", "Title", "Hours", "Code Title Hours")
                and not is_instruction_line(next_line)
            ):
                title = clean_title(next_line)
                i += 1

        # Optional next line may be hours only
        if i + 1 < len(lines):
            possible_hours = lines[i + 1]
            if re.fullmatch(r"\d+(?:-\d+)?", possible_hours):
                hours = possible_hours
                i += 1

        if hours is None:
            hours = pending_hours

        current_category["courses"].append({
            "code": code,
            "title": title,
            "hours": hours
        })

        i += 1
        continue

    i += 1

# ----------------------------
# SAVE
# ----------------------------
with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
    json.dump(geneds, f, indent=2)

print(f"Saved {len(geneds)} general education categories to {OUTPUT_FILE}")