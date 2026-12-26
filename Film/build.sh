#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
clang++ -O3 -std=c++20 -fobjc-arc -framework Foundation -framework Metal -framework MetalPerformanceShaders -framework AVFoundation -framework CoreVideo -framework CoreMedia -framework ImageIO -framework CoreGraphics -framework CoreFoundation -framework QuartzCore -Wno-deprecated-declarations -Wno-c++11-narrowing Stage.mm -o Stage
