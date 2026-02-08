// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IdentityRegistry
 * @notice On-chain registry for domain-based client identities
 * @dev Only the ZK Verifier contract can register identities
 */
contract IdentityRegistry {
    struct Identity {
        bytes32 domainHash;
        uint64 issuedAt;
        uint64 expiresAt;
    }

    mapping(address => Identity) public identities;
    address public verifier;
    address public owner;

    event IdentityRegistered(
        address indexed user,
        bytes32 indexed domainHash,
        uint64 expiresAt
    );

    event VerifierUpdated(
        address indexed oldVerifier,
        address indexed newVerifier
    );

    event OwnershipTransferred(
        address indexed previousOwner,
        address indexed newOwner
    );

    error NotVerifier();
    error NotOwner();
    error ZeroAddress();

    modifier onlyVerifier() {
        if (msg.sender != verifier) revert NotVerifier();
        _;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setVerifier(address _verifier) external onlyOwner {
        if (_verifier == address(0)) revert ZeroAddress();
        emit VerifierUpdated(verifier, _verifier);
        verifier = _verifier;
    }

    function register(
        address user,
        bytes32 domainHash,
        uint64 expiry
    ) external onlyVerifier {
        if (user == address(0)) revert ZeroAddress();

        identities[user] = Identity({
            domainHash: domainHash,
            issuedAt: uint64(block.timestamp),
            expiresAt: expiry
        });

        emit IdentityRegistered(user, domainHash, expiry);
    }

    function isValid(address user) external view returns (bool) {
        Identity memory id = identities[user];
        return id.expiresAt > block.timestamp;
    }

    function getIdentity(address user)
        external
        view
        returns (
            bytes32 domainHash,
            uint64 issuedAt,
            uint64 expiresAt,
            bool valid
        )
    {
        Identity memory id = identities[user];
        return (
            id.domainHash,
            id.issuedAt,
            id.expiresAt,
            id.expiresAt > block.timestamp
        );
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}
