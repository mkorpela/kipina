# Puts Blood, Clang and the Visual Studio C++ libraries on this shell's path.
# Dot-source it first:  . .\tools\env.ps1
$bat = Get-ChildItem 'C:\Program Files*\Microsoft Visual Studio\*\*\VC\Auxiliary\Build\vcvars64.bat' -ErrorAction SilentlyContinue | Select-Object -Last 1
if ($bat -and -not $env:VCToolsInstallDir) {
    cmd /c "`"$($bat.FullName)`" >nul 2>&1 && set" | ForEach-Object {
        $name, $value = $_ -split '=', 2
        if ($name -and $value) { Set-Item -Path "env:$name" -Value $value }
    }
}
$env:Path = "$env:LOCALAPPDATA\Programs\Blood\bin;$HOME\scoop\apps\llvm\current\bin;$env:Path"
