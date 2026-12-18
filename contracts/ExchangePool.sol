// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract ExchangePool {
    using SafeERC20 for IERC20;
    IERC20 public immutable usdc;
    IERC20 public immutable yd;
    // 1 USDC (6 decimals) = 10 YD (18 decimals).
    uint256 public constant SCALE = 10 * 1e12;
    event Swapped(address indexed account, bool toYD, uint256 amountIn, uint256 amountOut);

    constructor(IERC20 stablecoin, IERC20 token) {
        usdc = stablecoin;
        yd = token;
    }

    function swap(bool toYD, uint256 amount) external {
        require(amount > 0 && (toYD || amount % SCALE == 0), "Invalid precision");
        uint256 output = toYD ? amount * SCALE : amount / SCALE;
        IERC20 inputToken = toYD ? usdc : yd;
        IERC20 outputToken = toYD ? yd : usdc;
        inputToken.safeTransferFrom(msg.sender, address(this), amount);
        outputToken.safeTransfer(msg.sender, output);
        emit Swapped(msg.sender, toYD, amount, output);
    }
}
