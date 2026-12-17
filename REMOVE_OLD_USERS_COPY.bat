@echo off
REM Run AFTER opening Cursor on C:\Downloads\Projects\boardcheck (not the Users path).
REM Deletes the leftover locked stub under the profile.

echo Removing C:\Users\vinod\Downloads\Projects\boardcheck ...
rmdir /s /q "C:\Users\vinod\Downloads\Projects\boardcheck"
if exist "C:\Users\vinod\Downloads\Projects\boardcheck" (
  echo FAILED: folder still locked. Close Cursor windows on that path and run again.
  exit /b 1
)
echo Done. Only C:\Downloads\Projects\boardcheck remains.
exit /b 0
