// 给定一个包含非负整数的 m x n 网格 grid ，请找出一条从左上角到右下角的路径，使得路径上的数字总和为最小。
//
// 说明：每次只能向下或者向右移动一步。
//
//
//
// 示例 1：
//
//
// 输入：grid = [[1,3,1],[1,5,1],[4,2,1]]
// 输出：7
// 解释：因为路径 1→3→1→1→1 的总和最小。
//
//
// 示例 2：
//
//
// 输入：grid = [[1,2,3],[4,5,6]]
// 输出：12
//
//
//
//
// 提示：
//
//
// m == grid.length
// n == grid[i].length
// 1 <= m, n <= 200
// 0 <= grid[i][j] <= 200
//
//
// Related Topics 数组 动态规划 矩阵 👍 1981 👎 0

package p0064

import (
	"math"
)

// leetcode submit region begin(Prohibit modification and deletion)
// 其实这道题非常直观，就是算当前节点的路径最小总和。其实就是找出从上面到当前点和左边到当前点中较小的那个数，加上当前节点的数就 OK 了。
// 使用动态规划，DP[i][j] 表示当前 (i, j) 下的最小数字总和，等于 DP[i-1][j] 和 DP[i][j-1] 两者中的最小值，加上当前 numbers[i][j]
func minPathSum(grid [][]int) int {
	dp := make([][]int, len(grid)+1)
	for i := range len(dp) {
		dp[i] = make([]int, len(grid[0])+1)
		dp[i][0] = math.MaxInt // 避免 dp 选中了填充的地方
	}
	for j := range len(dp[0]) {
		dp[0][j] = math.MaxInt
	}
	dp[0][1] = 0 // 让 dp[1][1] 选中 grid[0][0]
	for i := 1; i <= len(grid); i++ {
		for j := 1; j <= len(grid[0]); j++ {
			dp[i][j] = min(dp[i-1][j], dp[i][j-1]) + grid[i-1][j-1]
		}
	}
	return dp[len(grid)][len(grid[0])]
}

// leetcode submit region end(Prohibit modification and deletion)
