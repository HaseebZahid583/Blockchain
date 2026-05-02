// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title MuhammadHaseebZahid_supplychain
 * @author Muhammad Haseeb Zahid
 * @notice Roll Number: 22L-6800
 * @dev Supply Chain Management Smart Contract deployed on Polygon Mumbai Testnet
 *
 * This contract tracks products through a supply chain:
 * Manufacturer → Distributor → Retailer → Customer
 */
contract MuhammadHaseebZahid_supplychain {

    // ─────────────────────────────────────────────
    //  Enums
    // ─────────────────────────────────────────────

    /// @notice Participant roles in the supply chain
    enum Role {
        None,           // 0 – unregistered address
        Manufacturer,   // 1
        Distributor,    // 2
        Retailer,       // 3
        Customer        // 4
    }

    /// @notice Life-cycle status of a product
    enum Status {
        Manufactured,   // 0 – freshly registered
        InTransit,      // 1 – handed to distributor
        AtRetailer,     // 2 – handed to retailer
        Delivered       // 3 – delivered to customer
    }

    // ─────────────────────────────────────────────
    //  Structs
    // ─────────────────────────────────────────────

    struct Product {
        uint256 id;
        string  name;
        string  description;
        address currentOwner;
        Status  status;
        uint256 timestamp;
    }

    struct HistoryRecord {
        address owner;
        Status  status;
        uint256 timestamp;
        string  note;
    }

    // ─────────────────────────────────────────────
    //  State Variables
    // ─────────────────────────────────────────────

    address public admin;
    uint256 public productCount;

    mapping(address => Role)              public roles;
    mapping(uint256 => Product)           public products;
    mapping(uint256 => HistoryRecord[])   private productHistory;

    // ─────────────────────────────────────────────
    //  Events
    // ─────────────────────────────────────────────

    event RoleAssigned(address indexed account, Role role);
    event ProductRegistered(
        uint256 indexed productId,
        string  name,
        address indexed manufacturer,
        uint256 timestamp
    );
    event ProductTransferred(
        uint256 indexed productId,
        address indexed from,
        address indexed to,
        Status  newStatus,
        uint256 timestamp
    );

    // ─────────────────────────────────────────────
    //  Modifiers
    // ─────────────────────────────────────────────

    modifier onlyAdmin() {
        require(msg.sender == admin, "MHZ: caller is not the admin");
        _;
    }

    modifier onlyRole(Role _role) {
        require(roles[msg.sender] == _role, "MHZ: caller does not have the required role");
        _;
    }

    modifier productExists(uint256 _productId) {
        require(
            _productId > 0 && _productId <= productCount,
            "MHZ: product does not exist"
        );
        _;
    }

    // ─────────────────────────────────────────────
    //  Constructor
    // ─────────────────────────────────────────────

    constructor() {
        admin = msg.sender;
        // The deployer is the first manufacturer by default
        roles[msg.sender] = Role.Manufacturer;
        emit RoleAssigned(msg.sender, Role.Manufacturer);
    }

    // ─────────────────────────────────────────────
    //  Role Management
    // ─────────────────────────────────────────────

    /**
     * @notice Assign a role to any address (admin only)
     * @param _account  Ethereum address to assign the role to
     * @param _role     Role enum value (1=Manufacturer, 2=Distributor, 3=Retailer, 4=Customer)
     */
    function assignRole(address _account, Role _role) external onlyAdmin {
        require(_account != address(0), "MHZ: zero address not allowed");
        require(_role != Role.None,     "MHZ: cannot assign None role");
        roles[_account] = _role;
        emit RoleAssigned(_account, _role);
    }

    /**
     * @notice Remove a role from an address (admin only)
     * @param _account  Ethereum address to remove role from
     */
    function revokeRole(address _account) external onlyAdmin {
        require(_account != admin, "MHZ: cannot revoke admin role");
        roles[_account] = Role.None;
        emit RoleAssigned(_account, Role.None);
    }

    // ─────────────────────────────────────────────
    //  Product Management
    // ─────────────────────────────────────────────

    /**
     * @notice Register a new product (Manufacturer only)
     * @param _name         Product name
     * @param _description  Product description
     * @return newId        The assigned product ID
     */
    function registerProduct(
        string calldata _name,
        string calldata _description
    ) external onlyRole(Role.Manufacturer) returns (uint256 newId) {
        require(bytes(_name).length > 0,        "MHZ: product name cannot be empty");
        require(bytes(_description).length > 0, "MHZ: description cannot be empty");

        productCount++;
        newId = productCount;

        products[newId] = Product({
            id:           newId,
            name:         _name,
            description:  _description,
            currentOwner: msg.sender,
            status:       Status.Manufactured,
            timestamp:    block.timestamp
        });

        productHistory[newId].push(HistoryRecord({
            owner:     msg.sender,
            status:    Status.Manufactured,
            timestamp: block.timestamp,
            note:      "Product registered by manufacturer"
        }));

        emit ProductRegistered(newId, _name, msg.sender, block.timestamp);
    }

    /**
     * @notice Transfer product from Manufacturer to Distributor
     * @param _productId    ID of the product to transfer
     * @param _distributor  Address of the target distributor
     */
    function transferToDistributor(
        uint256 _productId,
        address _distributor
    ) external onlyRole(Role.Manufacturer) productExists(_productId) {
        require(roles[_distributor] == Role.Distributor, "MHZ: target is not a Distributor");
        require(products[_productId].currentOwner == msg.sender, "MHZ: caller is not the current owner");
        require(products[_productId].status == Status.Manufactured, "MHZ: product is not in Manufactured status");

        _transfer(_productId, _distributor, Status.InTransit, "Transferred to distributor");
    }

    /**
     * @notice Transfer product from Distributor to Retailer
     * @param _productId  ID of the product to transfer
     * @param _retailer   Address of the target retailer
     */
    function transferToRetailer(
        uint256 _productId,
        address _retailer
    ) external onlyRole(Role.Distributor) productExists(_productId) {
        require(roles[_retailer] == Role.Retailer, "MHZ: target is not a Retailer");
        require(products[_productId].currentOwner == msg.sender, "MHZ: caller is not the current owner");
        require(products[_productId].status == Status.InTransit, "MHZ: product is not InTransit");

        _transfer(_productId, _retailer, Status.AtRetailer, "Transferred to retailer");
    }

    /**
     * @notice Transfer product from Retailer to Customer (final delivery)
     * @param _productId  ID of the product to transfer
     * @param _customer   Address of the customer
     */
    function transferToCustomer(
        uint256 _productId,
        address _customer
    ) external onlyRole(Role.Retailer) productExists(_productId) {
        require(roles[_customer] == Role.Customer, "MHZ: target is not a Customer");
        require(products[_productId].currentOwner == msg.sender, "MHZ: caller is not the current owner");
        require(products[_productId].status == Status.AtRetailer, "MHZ: product is not AtRetailer");

        _transfer(_productId, _customer, Status.Delivered, "Delivered to customer");
    }

    // ─────────────────────────────────────────────
    //  View / Query Functions
    // ─────────────────────────────────────────────

    /**
     * @notice Get full details of a product
     */
    function getProduct(uint256 _productId)
        external
        view
        productExists(_productId)
        returns (
            uint256 id,
            string  memory name,
            string  memory description,
            address currentOwner,
            Status  status,
            uint256 timestamp
        )
    {
        Product storage p = products[_productId];
        return (p.id, p.name, p.description, p.currentOwner, p.status, p.timestamp);
    }

    /**
     * @notice Get the full audit trail of a product
     */
    function getProductHistory(uint256 _productId)
        external
        view
        productExists(_productId)
        returns (HistoryRecord[] memory)
    {
        return productHistory[_productId];
    }

    /**
     * @notice Get the role of any address
     */
    function getRole(address _account) external view returns (Role) {
        return roles[_account];
    }

    /**
     * @notice Get the total number of products registered
     */
    function getTotalProducts() external view returns (uint256) {
        return productCount;
    }

    // ─────────────────────────────────────────────
    //  Internal Helpers
    // ─────────────────────────────────────────────

    function _transfer(
        uint256 _productId,
        address _to,
        Status  _newStatus,
        string  memory _note
    ) internal {
        address _from = products[_productId].currentOwner;

        products[_productId].currentOwner = _to;
        products[_productId].status       = _newStatus;
        products[_productId].timestamp    = block.timestamp;

        productHistory[_productId].push(HistoryRecord({
            owner:     _to,
            status:    _newStatus,
            timestamp: block.timestamp,
            note:      _note
        }));

        emit ProductTransferred(_productId, _from, _to, _newStatus, block.timestamp);
    }
}
