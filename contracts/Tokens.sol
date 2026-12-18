// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

contract YDToken is ERC20 {
    constructor() ERC20("University YD", "YD") {
        _mint(msg.sender, 10_000_000 ether);
    }
}

// Local testing only. No real stablecoins or fiat backing.
contract MockUSDC is ERC20, Ownable {
    mapping(address => bool) public claimed;
    constructor() ERC20("Test USDC", "USDC") Ownable(msg.sender) {
        _mint(msg.sender, 500_000e6);
    }
    function decimals() public pure override returns (uint8) { return 6; }
    function faucet(address account) external onlyOwner {
        require(!claimed[account], "Already claimed");
        claimed[account] = true;
        _mint(account, 100e6);
    }
}

contract Certificate is ERC721, Ownable {
    using Strings for uint256;
    uint256 public issued;
    mapping(uint256 => uint256) public courseOf;

    constructor() ERC721("Web3 University Certificate", "W3UC") Ownable(msg.sender) {}

    function issue(address student, uint256 courseId) external onlyOwner returns (uint256 id) {
        id = ++issued;
        courseOf[id] = courseId;
        _safeMint(student, id);
    }

    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        string memory json = string.concat('{"name":"Web3 University #', id.toString(),
            '","description":"Certificate of completion","attributes":[{"trait_type":"Course ID","value":',
            courseOf[id].toString(), '}]}');
        return string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
    }

    function _update(address to, uint256 id, address auth) internal override returns (address) {
        require(_ownerOf(id) == address(0), "Non-transferable certificate");
        return super._update(to, id, auth);
    }
}
