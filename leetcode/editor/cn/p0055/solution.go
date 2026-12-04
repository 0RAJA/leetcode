// 给你一个非负整数数组 nums ，你最初位于数组的 第一个下标 。数组中的每个元素代表你在该位置可以跳跃的最大长度。
//
// 判断你是否能够到达最后一个下标，如果可以，返回 true ；否则，返回 false 。
//
//
//
// 示例 1：
//
//
// 输入：nums = [2,3,1,1,4]
// 输出：true
// 解释：可以先跳 1 步，从下标 0 到达下标 1, 然后再从下标 1 跳 3 步到达最后一个下标。
//
//
// 示例 2：
//
//
// 输入：nums = [3,2,1,0,4]
// 输出：false
// 解释：无论怎样，总会到达下标为 3 的位置。但该下标的最大跳跃长度是 0 ， 所以永远不可能到达最后一个下标。
//
//
//
//
// 提示：
//
//
// 1 <= nums.length <= 10⁴
// 0 <= nums[i] <= 10⁵
//
//
// Related Topics 贪心 数组 动态规划 👍 3343 👎 0

package p0055

// leetcode submit region begin(Prohibit modification and deletion)
// 这道题有点像染色问题。maxStep = max(maxStep, now+nums[now])
// 我可以从零开始遍历每个节点，把该节点之后可以抵达的节点染上色，标明后续能够到达。 这些染色的节点，我后续也可以选择去遍历；
// 遍历到之后，我再拿它们当前节点的数值去染色后续可以到达的节点。
func canJump(nums []int) bool {
	maxStep := 0
	// 1. now <= maxStep 约定最大到达位置
	// 2. maxStep < len(nums) 如果做大可到达位置已覆盖终点则提前终止
	for now := 0; now <= maxStep && maxStep < len(nums); now++ {
		maxStep = max(maxStep, now+nums[now])
	}
	return maxStep+1 >= len(nums)
}

// leetcode submit region end(Prohibit modification and deletion)
