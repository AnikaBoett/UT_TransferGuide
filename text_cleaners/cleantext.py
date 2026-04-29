import re
import json
from collections import defaultdict

# ----------------------------
# CONFIG: Set this per school
# ----------------------------
SOURCE_SCHOOL = "Dixie Technical College"
INPUT_FILE = "raw_eq/DixieTech.txt"
OUTPUT_FILE = "all_equivalencies.json"          # master flat file
GROUPED_OUTPUT_FILE = "grouped_equivalencies.json"  # grouped for frontend

# ----------------------------
# FUNCTIONS
# ----------------------------
def extract_field(pattern, text):
    match = re.search(pattern, text)
    return match.group(1) if match else None

def extract_source(block):
    return {
        "prefix": extract_field(r'"Prefix"\s*:\s*"([^"]+)"', block),
        "number": extract_field(r'"Number"\s*:\s*"([^"]+)"', block),
        "title": extract_field(r'"Title"\s*:\s*"([^"]+)"', block),
        "minimum_grade": extract_field(r'"MinimumGrade"\s*:\s*"([^"]+)"', block),
    }

def extract_target(block):
    return {
        "prefix": extract_field(r'"Prefix"\s*:\s*"([^"]+)"', block),
        "number": extract_field(r'"Number"\s*:\s*"([^"]+)"', block),
        "title": extract_field(r'"Title"\s*:\s*"([^"]+)"', block),
        "credits": extract_field(r'"Credits"\s*:\s*"([^"]+)"', block),
        "course_id": extract_field(r'"CourseId"\s*:\s*(\d+)', block),
    }

# ----------------------------
# LOAD existing master data
# ----------------------------
try:
    with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
        existing_results = json.load(f)

        # Build deduplication set
        seen = {
            (
                r["source_school"],
                r["source"]["prefix"],
                r["source"]["number"],
                r["target"]["prefix"],
                r["target"]["number"]
            )
            for r in existing_results
        }

except FileNotFoundError:
    existing_results = []
    seen = set()

# ----------------------------
# READ messy input file
# ----------------------------
with open(INPUT_FILE, "r", encoding="utf-8") as f:
    text = f.read()

new_results = []

# ----------------------------
# EXTRACT data using regex
# ----------------------------
source_blocks = list(re.finditer(r'"SourceCourses"\s*:\s*\[\{(.*?)\}\]', text, re.DOTALL))

for source_match in source_blocks:
    source_block = source_match.group(1)
    source_data = extract_source(source_block)

    # Find corresponding TargetCourses
    start_pos = source_match.end()
    target_match = re.search(r'"TargetCourses"\s*:\s*\[\{(.*?)\}\]', text[start_pos:], re.DOTALL)

    if target_match:
        target_block = target_match.group(1)
        target_data = extract_target(target_block)

        # Deduplication key
        key = (
            SOURCE_SCHOOL,
            source_data["prefix"],
            source_data["number"],
            target_data["prefix"],
            target_data["number"]
        )

        if key not in seen:
            seen.add(key)
            new_results.append({
                "source_school": SOURCE_SCHOOL,
                "source": source_data,
                "target": target_data
            })

# ----------------------------
# COMBINE with existing data
# ----------------------------
all_results = existing_results + new_results

# ----------------------------
# SAVE master flat file
# ----------------------------
with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
    json.dump(all_results, f, indent=2)

# ----------------------------
# BUILD grouped file (ALL schools)
# ----------------------------
grouped = defaultdict(list)

for r in all_results:
    grouped[r["source_school"]].append({
        "source": r["source"],
        "target": r["target"]
    })

with open(GROUPED_OUTPUT_FILE, "w", encoding="utf-8") as f:
    json.dump(grouped, f, indent=2)

# ----------------------------
# DONE
# ----------------------------
print(f"Recovered {len(new_results)} new equivalencies for {SOURCE_SCHOOL}")
print(f"Total equivalencies stored: {len(all_results)}")