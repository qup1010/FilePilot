param(
    [string]$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path,
    [string]$PythonExe = ""
)

$ErrorActionPreference = "Stop"

$projectRootPath = (Resolve-Path -LiteralPath $ProjectRoot).Path
$backendResourceDir = Join-Path $projectRootPath "dist\backend"
$backendExe = Join-Path $projectRootPath "dist\file_pilot_api.exe"
$resourceExe = Join-Path $backendResourceDir "file_pilot_api.exe"
$pyinstallerWorkDir = Join-Path $projectRootPath ".tmp\pyinstaller-build"
$pyinstallerSpecDir = Join-Path $projectRootPath ".tmp\pyinstaller-spec"
$strategyCatalogPath = Join-Path $projectRootPath "frontend\src\lib\strategy-catalog.json"
$venvPython = Join-Path $projectRootPath ".venv\Scripts\python.exe"

if (-not $PythonExe) {
    if (Test-Path -LiteralPath $venvPython) {
        $PythonExe = $venvPython
    }
    else {
        $PythonExe = "python"
    }
}

Push-Location $projectRootPath
try {
    if (Test-Path -LiteralPath $backendResourceDir) {
        Get-ChildItem -LiteralPath $backendResourceDir -Force |
        Where-Object { $_.Name -ne ".gitkeep" } |
        Remove-Item -Recurse -Force
    }

    & $PythonExe -m PyInstaller `
        --noconfirm `
        --clean `
        --onefile `
        --noconsole `
        --name file_pilot_api `
        --paths . `
        --workpath $pyinstallerWorkDir `
        --specpath $pyinstallerSpecDir `
        --add-data "${strategyCatalogPath};frontend/src/lib" `
        --add-data "${projectRootPath}\frontend\src\i18n\languages.json;frontend/src/i18n" `
        --collect-submodules file_pilot `
        --collect-submodules uvicorn `
        --collect-submodules fastapi `
        --collect-submodules pptx `
        file_pilot/api/__main__.py

    if ($LASTEXITCODE -ne 0) {
        throw "PyInstaller failed with exit code $LASTEXITCODE."
    }

    if (-not (Test-Path -LiteralPath $backendExe -PathType Leaf)) {
        throw "PyInstaller succeeded but the backend executable was not found: $backendExe"
    }

    New-Item -ItemType Directory -Force -Path $backendResourceDir | Out-Null
    Copy-Item -LiteralPath $backendExe -Destination $resourceExe -Force

    Write-Output "Bundled backend ready: $resourceExe"
}
finally {
    Pop-Location
}


