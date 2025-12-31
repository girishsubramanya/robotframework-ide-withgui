from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import os
import robot
# robot.api.TestData was removed or moved.
# Using TestSuiteBuilder to parse without running, or get_model.
# TestSuiteBuilder is robust for test data parsing.
from robot.api import TestSuiteBuilder
from typing import List, Optional
import uvicorn

app = FastAPI()

PROJECTS_DIR = "projects"

class RunRequest(BaseModel):
    files: Optional[List[str]] = None
    tags: Optional[List[str]] = None

@app.get("/api/structure")
def get_structure():
    def scandir(path):
        items = []
        try:
            for entry in os.scandir(path):
                if entry.is_dir():
                    items.append({
                        "name": entry.name,
                        "type": "directory",
                        "path": entry.path,
                        "children": scandir(entry.path)
                    })
                else:
                    items.append({
                        "name": entry.name,
                        "type": "file",
                        "path": entry.path
                    })
        except FileNotFoundError:
            pass # Handle case where directory might not exist
        return items
    return scandir(PROJECTS_DIR)

@app.get("/api/robotfiles")
def get_robot_files():
    robot_files = []
    for root, dirs, files in os.walk(PROJECTS_DIR):
        for file in files:
            if file.endswith(".robot"):
                robot_files.append(os.path.join(root, file))
    return robot_files

@app.get("/api/file")
def get_file(path: str):
    # Security check: ensure path is within PROJECTS_DIR
    if not os.path.abspath(path).startswith(os.path.abspath(PROJECTS_DIR)):
         raise HTTPException(status_code=403, detail="Access denied")

    if not os.path.exists(path) or not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="File not found")

    try:
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()
        return {"content": content, "path": path}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/tags")
def get_tags():
    tags = set()
    for root, dirs, files in os.walk(PROJECTS_DIR):
        for file in files:
            if file.endswith(".robot"):
                try:
                    path = os.path.join(root, file)
                    # TestSuiteBuilder parses the suite structure
                    suite = TestSuiteBuilder().build(path)

                    # We need to traverse the suite to find all tests
                    def collect_tags(suite):
                        for test in suite.tests:
                            tags.update(test.tags)
                        for child in suite.suites:
                            collect_tags(child)

                    collect_tags(suite)
                except Exception as e:
                    print(f"Error parsing {file}: {e}")
    return sorted(list(tags))

@app.post("/api/run")
def run_tests(request: RunRequest):
    args = []
    if request.tags:
        for tag in request.tags:
            args.extend(["--include", tag])

    # If files are provided, pass them as arguments.
    # If tags are provided but no files, we should probably run on the whole projects dir
    # or let user specify.
    # The requirement says "run the test cases wither by the selected robot files or using tags".

    targets = []
    if request.files:
        targets.extend(request.files)
    else:
        # Default to all projects if no specific files selected
        targets.append(PROJECTS_DIR)

    # Output directory
    output_dir = "output"
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    # Construct full arguments: options first, then data sources
    final_args = ["--outputdir", output_dir] + args + targets

    print(f"Running robot with args: {final_args}")

    try:
        # robot.run_cli executes and by default exits. We set exit=False.
        result = robot.run_cli(final_args, exit=False)
        return {"return_code": result, "output_dir": output_dir}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

app.mount("/", StaticFiles(directory="app/static", html=True), name="static")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
