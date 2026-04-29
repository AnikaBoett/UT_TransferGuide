import re
import json

# ----------------------------
# CONFIG
# ----------------------------
INPUT_FILE = "major.txt"
OUTPUT_FILE = "majors.json"
MAJOR_NAME = "Recreation and Sport Management - Health and Wellness Emphasis"

# ----------------------------
# HELPERS
# ----------------------------
def is_course_line(line):
    return re.match(r'^[A-Z]{3,4}\s*\d{4}', line)

def extract_courses(line):
    return re.findall(r'[A-Z]{3,4}\s*\d{4}', line)

def parse_course(line):
    parts = re.split(r'\t+', line)

    if len(parts) >= 3:
        code = parts[0].strip()
        title = parts[1].strip()
        hours = parts[2].strip()
    else:
        match = re.match(r'^([A-Z]{3,4}\s*\d{4})\s+(.*?)\s+(\d[\d\-]*)$', line)
        if not match:
            return None
        code, title, hours = match.groups()

    return {
        "type": "course",
        "code": code,
        "title": title,
        "hours": hours
    }

def parse_category(line):
    parts = re.split(r'\t+', line)

    if len(parts) >= 2:
        return {
            "type": "category",
            "name": parts[0].strip(),
            "hours": parts[-1].strip()
        }

    return None

def is_group_start(line):
    return (
        "Complete one" in line or
        "Pick one" in line or
        "Choose" in line
    )

# ----------------------------
# GROUP PARSER
# ----------------------------
def parse_group(lines, start_index):
    group = {
        "type": "group",
        "rule": "choose",
        "count": 1,
        "options": []
    }

    i = start_index + 1
    current_option = []

    while i < len(lines):
        line = lines[i]

        # Stop if new section
        if "Requirements" in line:
            break

        # New option via "or"
        if line.lower().startswith("or"):
            if current_option:
                group["options"].append({
                    "type": "series" if len(current_option) > 1 else "course",
                    "courses": current_option if len(current_option) > 1 else None,
                    "code": current_option[0] if len(current_option) == 1 else None
                })
                current_option = []

            # capture course on same "or ..." line
            codes = extract_courses(line)
            current_option.extend(codes)

            i += 1
            continue

        # Extract course codes
        codes = extract_courses(line)
        if codes:
            current_option.extend(codes)

        # Stop if another group starts
        if i != start_index + 1 and is_group_start(line):
            break

        i += 1

    # Add last option
    if current_option:
        group["options"].append({
            "type": "series" if len(current_option) > 1 else "course",
            "courses": current_option if len(current_option) > 1 else None,
            "code": current_option[0] if len(current_option) == 1 else None
        })

    return group, i

# ----------------------------
# READ INPUT
# ----------------------------
with open(INPUT_FILE, "r", encoding="utf-8") as f:
    lines = [line.strip() for line in f if line.strip()]

# ----------------------------
# PARSE MAJOR
# ----------------------------
major_data = {
    "major": MAJOR_NAME,
    "sections": []
}

current_section = None
i = 0

while i < len(lines):
    line = lines[i]

    # ----------------------------
    # Section headers
    # ----------------------------
    if "Requirements" in line:
        current_section = {
            "name": line,
            "requirements": []
        }
        major_data["sections"].append(current_section)
        i += 1
        continue

    # Skip headers
    if line in ["Course List", "Code Title Hours"] or "Code" in line:
        i += 1
        continue

    if not current_section:
        i += 1
        continue

    # ----------------------------
    # GROUPS (NEW FEATURE)
    # ----------------------------
    if is_group_start(line):
        group, new_index = parse_group(lines, i)
        current_section["requirements"].append(group)
        i = new_index
        continue

    # ----------------------------
    # Courses
    # ----------------------------
    if is_course_line(line):
        course = parse_course(line)
        if course:
            current_section["requirements"].append(course)
        i += 1
        continue

    # ----------------------------
    # Categories
    # ----------------------------
    category = parse_category(line)
    if category:
        current_section["requirements"].append(category)
        i += 1
        continue

    i += 1

# ----------------------------
# LOAD EXISTING MAJORS
# ----------------------------
try:
    with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
        all_majors = json.load(f)
        if not isinstance(all_majors, list):
            all_majors = []
except FileNotFoundError:
    all_majors = []

# ----------------------------
# DEDUPLICATE
# ----------------------------
existing_names = {m["major"] for m in all_majors}

if MAJOR_NAME not in existing_names:
    all_majors.append(major_data)
    print(f"Added major: {MAJOR_NAME}")
else:
    print(f"Major '{MAJOR_NAME}' already exists. Skipping...")

# ----------------------------
# SAVE
# ----------------------------
with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
    json.dump(all_majors, f, indent=2)

print(f"Total majors stored: {len(all_majors)}")