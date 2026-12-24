import {
  HStack,
  Rectangle,
  RoundedRectangle,
  Text,
  VStack,
  ZStack,
} from "scripting"
import { isRelatedCell } from "../sudoku"
import { GameSettings, Palette } from "../types"

export interface BoardProps {
  puzzle: number[]
  solution: number[]
  board: number[]
  notes: number[][]
  selectedIndex: number | null
  settings: GameSettings
  palette: Palette
  boardSize: number
  onSelectCell: (index: number) => void
}

export function Board(props: BoardProps) {
  const {
    puzzle,
    solution,
    board,
    notes,
    selectedIndex,
    settings,
    palette,
    boardSize,
    onSelectCell,
  } = props

  const cellGap = 1
  const boxGap = 2
  const innerSize = boardSize - 2 * boxGap - 6 * cellGap
  const cellSize = Math.floor(innerSize / 9)
  const actualBoardWidth = cellSize * 9 + 6 * cellGap + 2 * boxGap
  const selectedVal =
    selectedIndex !== null && board[selectedIndex] > 0
      ? board[selectedIndex]
      : 0

  const rows: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  const cols: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8]

  const renderCell = (row: number, col: number) => {
    const idx = row * 9 + col
    const value = board[idx]
    const isGiven = puzzle[idx] !== 0
    const isSelected = selectedIndex === idx
    const isRelated =
      settings.highlightRelated &&
      selectedIndex !== null &&
      isRelatedCell(selectedIndex, idx)
    const isSame =
      settings.highlightSame &&
      selectedVal > 0 &&
      value === selectedVal &&
      !isSelected
    const isMistake =
      settings.showMistakes &&
      !isGiven &&
      value !== 0 &&
      value !== solution[idx]

    let bg = isGiven ? palette.givenCellBg : palette.emptyCellBg
    if (isRelated) bg = palette.relatedCellBg
    if (isSame) bg = palette.sameNumCellBg
    if (isMistake) bg = palette.mistakeCellBg
    if (isSelected) bg = palette.selectedCellBg

    let textColor = isGiven ? palette.text : palette.userText
    if (isMistake) textColor = palette.mistakeText

    const cellNotes = notes[idx] || []
    const noteFontSize = Math.max(8, Math.floor(cellSize * 0.24))
    const noteCellSize = Math.floor((cellSize - 4) / 3)
    const numFontSize = Math.max(18, Math.floor(cellSize * 0.56))

    return (
      <ZStack
        key={`c-${idx}`}
        frame={{ width: cellSize, height: cellSize }}
        background={bg}
        overlay={
          isSelected ? (
            <Rectangle
              stroke={{
                shapeStyle: isMistake
                  ? palette.mistakeText
                  : palette.selectedCellBorder,
                strokeStyle: { lineWidth: 2 },
              }}
            />
          ) : undefined
        }
        onTapGesture={() => onSelectCell(idx)}
      >
        {value > 0 ? (
          <Text
            font={numFontSize}
            fontWeight={isGiven ? "semibold" : isMistake ? "bold" : "medium"}
            foregroundStyle={textColor}
          >
            {String(value)}
          </Text>
        ) : cellNotes.length > 0 ? (
          <VStack spacing={0} padding={2}>
            {[0, 1, 2].map((nr) => (
              <HStack key={`nr-${idx}-${nr}`} spacing={0}>
                {[1, 2, 3].map((nc) => {
                  const n = nr * 3 + nc
                  const active = cellNotes.includes(n)
                  return (
                    <Text
                      key={`nc-${idx}-${n}`}
                      font={noteFontSize}
                      fontWeight={
                        active && selectedVal === n && settings.highlightSame
                          ? "bold"
                          : "regular"
                      }
                      foregroundStyle={
                        active && selectedVal === n && settings.highlightSame
                          ? palette.accentBlue
                          : palette.noteText
                      }
                      frame={{ width: noteCellSize, height: noteCellSize }}
                    >
                      {active ? String(n) : " "}
                    </Text>
                  )
                })}
              </HStack>
            ))}
          </VStack>
        ) : (
          <Text font={1} opacity={0}>
            {" "}
          </Text>
        )}
      </ZStack>
    )
  }

  return (
    <VStack
      spacing={0}
      frame={{ width: actualBoardWidth, height: actualBoardWidth }}
      background={palette.cellLine}
      clipShape={{ type: "rect", cornerRadius: 12 }}
      overlay={
        <RoundedRectangle
          cornerRadius={12}
          stroke={{
            shapeStyle: palette.boardBorder,
            strokeStyle: { lineWidth: 1.5 },
          }}
        />
      }
    >
      {rows.map((row) => {
        const isBoxTop = row === 3 || row === 6
        return (
          <VStack key={`row-wrap-${row}`} spacing={0}>
            {row > 0 ? (
              <ZStack
                frame={{
                  width: actualBoardWidth,
                  height: isBoxTop ? boxGap : cellGap,
                }}
                background={isBoxTop ? palette.boxLine : palette.cellLine}
              />
            ) : null}
            <HStack spacing={0}>
              {cols.map((col) => {
                const isBoxLeft = col === 3 || col === 6
                return (
                  <HStack key={`cell-wrap-${row}-${col}`} spacing={0}>
                    {col > 0 ? (
                      <ZStack
                        frame={{
                          width: isBoxLeft ? boxGap : cellGap,
                          height: cellSize,
                        }}
                        background={
                          isBoxLeft ? palette.boxLine : palette.cellLine
                        }
                      />
                    ) : null}
                    {renderCell(row, col)}
                  </HStack>
                )
              })}
            </HStack>
          </VStack>
        )
      })}
    </VStack>
  )
}
