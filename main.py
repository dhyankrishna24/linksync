import os
import sys

# Ensure repository root and desktop folder are in python path
root_dir = os.path.dirname(os.path.abspath(__file__))
desktop_dir = os.path.join(root_dir, 'desktop')
for p in (root_dir, desktop_dir):
    if p and p not in sys.path:
        sys.path.insert(0, p)

try:
    from desktop.main import start_app
except ModuleNotFoundError:
    from main import start_app

if __name__ == '__main__':
    start_app()
