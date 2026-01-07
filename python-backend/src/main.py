#!/usr/bin/env python3
"""Main entry point to start the Strawberry GraphQL dev server."""
import os
import sys
import subprocess
from pathlib import Path

# Get the python-backend directory (parent of src/)
backend_dir = Path(__file__).parent.parent.absolute()
# Get the src directory
src_dir = Path(__file__).parent.absolute()

# Install the package first
print("Installing package...")
try:
    subprocess.run(
        ["pip", "install", "."],
        cwd=backend_dir,
        check=True
    )
    print("Package installed successfully.\n")
except subprocess.CalledProcessError as e:
    print(f"Error installing package: {e}")
    sys.exit(1)
except FileNotFoundError:
    print("Error: 'pip' command not found. Make sure pip is installed.")
    sys.exit(1)

# Change to src directory so imports work correctly
os.chdir(src_dir)

# Run strawberry dev server
# The schema is in api.schema module with the schema variable
print("Starting Strawberry dev server...")
try:
    subprocess.run(
        ["strawberry", "dev", "api.schema:schema"],
        cwd=src_dir,
        check=True
    )
except KeyboardInterrupt:
    print("\nShutting down dev server...")
    sys.exit(0)
except subprocess.CalledProcessError as e:
    print(f"Error starting dev server: {e}")
    sys.exit(1)
except FileNotFoundError:
    print("Error: 'strawberry' command not found. Make sure strawberry-graphql is installed.")
    print("Install it with: pip install strawberry-graphql")
    sys.exit(1)

