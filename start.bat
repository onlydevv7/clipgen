@echo off
cd /d "%~dp0"
py -m pip install numpy
py clip_generator.py
pause
