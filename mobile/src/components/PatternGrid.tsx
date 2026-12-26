import React, { useMemo, useRef, useState } from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";

const GRID_SIZE = 5;
const BOARD_SIZE = 300;
const PADDING = 24;
const STEP = (BOARD_SIZE - PADDING * 2) / (GRID_SIZE - 1);
const HIT_RADIUS = 26;

interface PatternGridProps {
  onPatternChange: (pattern: number[]) => void;
  onPatternComplete?: (pattern: number[]) => void;
  disabled?: boolean;
}

function getNodeCenter(index: number) {
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  return {
    x: PADDING + col * STEP,
    y: PADDING + row * STEP,
  };
}

function findNearestNode(x: number, y: number): number | null {
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
    const center = getNodeCenter(i);
    const dx = x - center.x;
    const dy = y - center.y;
    if (Math.hypot(dx, dy) <= HIT_RADIUS) {
      return i;
    }
  }
  return null;
}

export function PatternGrid({
  onPatternChange,
  onPatternComplete,
  disabled = false,
}: PatternGridProps) {
  const [nodes, setNodes] = useState<number[]>([]);
  const nodesRef = useRef<number[]>([]);

  const updateNodes = (next: number[]) => {
    nodesRef.current = next;
    setNodes(next);
    onPatternChange(next);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: () => !disabled,
        onPanResponderGrant: (evt) => {
          const hit = findNearestNode(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
          updateNodes(hit === null ? [] : [hit]);
        },
        onPanResponderMove: (evt) => {
          const hit = findNearestNode(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
          if (hit !== null && !nodesRef.current.includes(hit)) {
            updateNodes([...nodesRef.current, hit]);
          }
        },
        onPanResponderRelease: () => {
          if (nodesRef.current.length >= 4 && onPatternComplete) {
            onPatternComplete(nodesRef.current);
          }
        },
      }),
    [disabled, onPatternComplete]
  );

  const polylinePoints = nodes
    .map((idx) => {
      const c = getNodeCenter(idx);
      return `${c.x},${c.y}`;
    })
    .join(" ");

  return (
    <View style={styles.board} {...panResponder.panHandlers}>
      <Svg width={BOARD_SIZE} height={BOARD_SIZE}>
        {nodes.length > 1 && (
          <Polyline
            points={polylinePoints}
            fill="none"
            stroke="#4f9cf9"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.9}
          />
        )}
        {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, idx) => {
          const c = getNodeCenter(idx);
          const active = nodes.includes(idx);
          return (
            <React.Fragment key={idx}>
              {active && <Circle cx={c.x} cy={c.y} r={16} fill="rgba(79,156,249,0.22)" />}
              <Circle
                cx={c.x}
                cy={c.y}
                r={active ? 9 : 7}
                fill={active ? "#4f9cf9" : "#2e3b56"}
                stroke={active ? "#a9ceff" : "#445578"}
                strokeWidth={2}
              />
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    borderRadius: 20,
    backgroundColor: "#0e131e",
    borderWidth: 1,
    borderColor: "#253046",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
  },
});
