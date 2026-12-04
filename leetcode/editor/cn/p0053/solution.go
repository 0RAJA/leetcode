// 给你一个整数数组 nums ，请你找出一个具有最大和的连续子数组（子数组最少包含一个元素），返回其最大和。
//
// 子数组 是数组中的一个连续部分。
//
//
//
// 示例 1：
//
//
// 输入：nums = [-2,1,-3,4,-1,2,1,-5,4]
// 输出：6
// 解释：连续子数组 [4,-1,2,1] 的和最大，为 6 。
//
//
// 示例 2：
//
//
// 输入：nums = [1]
// 输出：1
//
//
// 示例 3：
//
//
// 输入：nums = [5,4,-1,7,8]
// 输出：23
//
//
//
//
// 提示：
//
//
// 1 <= nums.length <= 10⁵
// -10⁴ <= nums[i] <= 10⁴
//
//
//
//
// 进阶：如果你已经实现复杂度为 O(n) 的解法，尝试使用更为精妙的 分治法 求解。
//
// Related Topics 数组 分治 动态规划 👍 7536 👎 0

package p0053

import (
	"math"
)

// leetcode submit region begin(Prohibit modification and deletion)
// 这题我理解有点像贪心
// 我维护一个连续子数组的和。每次到达新的节点时，我会看前面这些和是正的还是负的：
//
//	如果它是正的，说明拿过来继续对我有利，我就保留它；
//	如果它是负的，我就选择把它抛弃，从我自身开始再往后面去算。
func maxSubArray(nums []int) (res int) {
	sum := math.MinInt32
	res = sum
	for _, v := range nums {
		sum = max(sum+v, v)
		res = max(res, sum)
	}
	return
}

// leetcode submit region end(Prohibit modification and deletion)
