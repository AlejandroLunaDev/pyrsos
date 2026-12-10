# Starts Claude Code with only this repo's MCP servers (context7, playwright, blender), leaving out every user-level one.
# Run it from the repo root or any worktree of it: .\claude.ps1
Set-Location $PSScriptRoot
# Arguments first: --mcp-config takes every value after it.
claude @args --strict-mcp-config --mcp-config "$PSScriptRoot\.mcp.json"
