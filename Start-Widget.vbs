Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
' Prefer the packaged build: running node_modules\electron.exe makes Windows call the app
' "Electron" and show the Electron icon in the taskbar, Alt+Tab and notifications.
packagedExe = dir & "\dist\win-unpacked\Persian Glass Widget.exe"
electronExe = dir & "\node_modules\electron\dist\electron.exe"
If fso.FileExists(packagedExe) Then
  shell.Run """" & packagedExe & """", 0, False
Else
  shell.Run """" & electronExe & """ """ & dir & """", 0, False
End If
