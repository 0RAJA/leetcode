package p0064

import (
	"testing"
)

func Test_minPathSum(t *testing.T) {
	type args struct {
		grid [][]int
	}

	tests := []struct {
		name string
		args args
		want int
	}{
		{
			name: "3x3",
			args: args{grid: [][]int{
				{1, 3, 1},
				{1, 5, 1},
				{4, 2, 1},
			}},
			want: 7,
		},
		{
			name: "2*3",
			args: args{grid: [][]int{{1, 2, 3}, {4, 5, 6}}},
			want: 12,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := minPathSum(tt.args.grid); got != tt.want {
				t.Errorf("minPathSum(%v) = %d, want %d", tt.args.grid, got, tt.want)
			}
		})
	}
}
