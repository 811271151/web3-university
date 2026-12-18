// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {SafeERC20, IERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Certificate} from "./Tokens.sol";

contract University is Ownable {
    using SafeERC20 for IERC20;
    struct Course { address instructor; uint256 price; }
    mapping(uint256 => Course) public courses;
    mapping(uint256 => mapping(address => bool)) public purchased;
    mapping(uint256 => mapping(address => uint256)) public certificateId;
    IERC20 public immutable yd;
    Certificate public immutable certificate;
    uint256 public constant PUBLISH_REWARD = 20 ether;
    uint256 public constant COMPLETE_REWARD = 5 ether;

    event Published(uint256 indexed id, address indexed instructor, uint256 price);
    event Purchased(uint256 indexed id, address indexed student, address indexed instructor, uint256 price);
    event Completed(uint256 indexed id, address indexed student, uint256 tokenId);

    constructor(IERC20 token) Ownable(msg.sender) {
        yd = token;
        certificate = new Certificate();
    }

    // The platform verifies the signed-in instructor and stores the media before registering.
    function publish(uint256 id, address instructor, uint256 price) external onlyOwner {
        require(id != 0 && courses[id].instructor == address(0), "Invalid course id");
        require(instructor != address(0) && price > 0, "Invalid course");
        courses[id] = Course(instructor, price);
        yd.safeTransfer(instructor, PUBLISH_REWARD);
        emit Published(id, instructor, price);
    }

    function buy(uint256 id) external {
        Course memory course = courses[id];
        require(course.instructor != address(0) && course.instructor != msg.sender, "Invalid purchase");
        require(!purchased[id][msg.sender], "Already enrolled");
        purchased[id][msg.sender] = true;
        yd.safeTransferFrom(msg.sender, course.instructor, course.price);
        emit Purchased(id, msg.sender, course.instructor, course.price);
    }

    // Only the server attesting to learning progress can trigger the one-time award.
    function complete(uint256 id, address student) external onlyOwner {
        require(purchased[id][student] && certificateId[id][student] == 0, "Ineligible");
        uint256 tokenId = certificate.issue(student, id);
        certificateId[id][student] = tokenId;
        yd.safeTransfer(student, COMPLETE_REWARD);
        emit Completed(id, student, tokenId);
    }
}
