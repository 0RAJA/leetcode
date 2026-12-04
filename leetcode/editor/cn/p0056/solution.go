// 以数组 intervals 表示若干个区间的集合，其中单个区间为 intervals[i] = [starti, endi] 。请你合并所有重叠的区间，并返
// 回 一个不重叠的区间数组，该数组需恰好覆盖输入中的所有区间 。
//
//
//
// 示例 1：
//
//
// 输入：intervals = [[1,3],[2,6],[8,10],[15,18]]
// 输出：[[1,6],[8,10],[15,18]]
// 解释：区间 [1,3] 和 [2,6] 重叠, 将它们合并为 [1,6].
//
//
// 示例 2：
//
//
// 输入：intervals = [[1,4],[4,5]]
// 输出：[[1,5]]
// 解释：区间 [1,4] 和 [4,5] 可被视为重叠区间。
//
// 示例 3：
//
//
// 输入：intervals = [[4,7],[1,4]]
// 输出：[[1,7]]
// 解释：区间 [1,4] 和 [4,7] 可被视为重叠区间。
//
//
//
//
// 提示：
//
//
// 1 <= intervals.length <= 10⁴
// intervals[i].length == 2
// 0 <= starti <= endi <= 10⁴
//
//
// Related Topics 数组 排序 快速排序 👍 2907 👎 0

package p0056

import (
	"slices"
)

// leetcode submit region begin(Prohibit modification and deletion)
// 首先，拿每个元素的首位起始区间去做一轮排序。
// 接着，需要维护两个变量：一个是区间的开始，一个是区间的结束。
// 然后依次向后遍历，拿当前遍历到的元素首位与全局区间的结束进行对比：
//  1. 如果当前区间的首位小于等于全局区间的末位：则需要做一轮更新，将当前区间的末位作为全局区间的末位，继续向后遍历。
//  2. 如果当前区间的首位大于整体维护的区间末位：则将全局区间（维护的首尾）写入，并更新整体维护区间的首尾，使其首尾变为当前区间的首尾。
func merge(intervals [][]int) (res [][]int) {
	slices.SortFunc(intervals, func(a, b []int) int {
		if a[0] == b[0] {
			return a[1] - b[1]
		}
		return a[0] - b[0]
	})
	globalStart, globalEnd := intervals[0][0], intervals[0][1]
	for i := 1; i < len(intervals); i++ {
		nowStart := intervals[i][0]
		nowEnd := intervals[i][1]
		if nowStart <= globalEnd {
			globalEnd = max(globalEnd, nowEnd)
		} else {
			res = append(res, []int{globalStart, globalEnd})
			globalStart = nowStart
			globalEnd = nowEnd
		}
	}
	res = append(res, []int{globalStart, globalEnd})
	return
}

// leetcode submit region end(Prohibit modification and deletion)
