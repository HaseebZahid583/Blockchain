// test/supplychain.test.js
// Muhammad Haseeb Zahid – 22L-6800
// Unit tests for MuhammadHaseebZahid_supplychain

const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MuhammadHaseebZahid_supplychain", function () {
  let supplyChain;
  let admin, manufacturer, distributor, retailer, customer, stranger;

  // Role enum values (mirror the Solidity enum)
  const Role = {
    None: 0,
    Manufacturer: 1,
    Distributor: 2,
    Retailer: 3,
    Customer: 4,
  };

  // Status enum values
  const Status = {
    Manufactured: 0,
    InTransit: 1,
    AtRetailer: 2,
    Delivered: 3,
  };

  beforeEach(async function () {
    [admin, manufacturer, distributor, retailer, customer, stranger] =
      await ethers.getSigners();

    const SupplyChain = await ethers.getContractFactory(
      "MuhammadHaseebZahid_supplychain"
    );
    supplyChain = await SupplyChain.deploy();
    await supplyChain.waitForDeployment();

    // Assign roles
    await supplyChain.assignRole(manufacturer.address, Role.Manufacturer);
    await supplyChain.assignRole(distributor.address, Role.Distributor);
    await supplyChain.assignRole(retailer.address, Role.Retailer);
    await supplyChain.assignRole(customer.address, Role.Customer);
  });

  // ── Deployment ──────────────────────────────────────────────────────────────
  describe("Deployment", function () {
    it("Should set the correct admin", async function () {
      expect(await supplyChain.admin()).to.equal(admin.address);
    });

    it("Should assign Manufacturer role to deployer", async function () {
      expect(await supplyChain.roles(admin.address)).to.equal(Role.Manufacturer);
    });

    it("Should start with zero products", async function () {
      expect(await supplyChain.getTotalProducts()).to.equal(0);
    });
  });

  // ── Role Management ─────────────────────────────────────────────────────────
  describe("Role Management", function () {
    it("Admin can assign roles", async function () {
      expect(await supplyChain.roles(distributor.address)).to.equal(
        Role.Distributor
      );
      expect(await supplyChain.roles(retailer.address)).to.equal(Role.Retailer);
      expect(await supplyChain.roles(customer.address)).to.equal(Role.Customer);
    });

    it("Non-admin cannot assign roles", async function () {
      await expect(
        supplyChain
          .connect(stranger)
          .assignRole(stranger.address, Role.Distributor)
      ).to.be.revertedWith("MHZ: caller is not the admin");
    });

    it("Admin can revoke a role", async function () {
      await supplyChain.revokeRole(distributor.address);
      expect(await supplyChain.roles(distributor.address)).to.equal(Role.None);
    });

    it("Cannot assign None role", async function () {
      await expect(
        supplyChain.assignRole(stranger.address, Role.None)
      ).to.be.revertedWith("MHZ: cannot assign None role");
    });
  });

  // ── Product Registration ────────────────────────────────────────────────────
  describe("Product Registration", function () {
    it("Manufacturer can register a product", async function () {
      await expect(
        supplyChain
          .connect(manufacturer)
          .registerProduct("Widget A", "Industrial widget")
      )
        .to.emit(supplyChain, "ProductRegistered")
        .withArgs(1, "Widget A", manufacturer.address, await latestTimestamp());

      expect(await supplyChain.getTotalProducts()).to.equal(1);
    });

    it("Non-manufacturer cannot register a product", async function () {
      await expect(
        supplyChain
          .connect(distributor)
          .registerProduct("Widget B", "Some widget")
      ).to.be.revertedWith("MHZ: caller does not have the required role");
    });

    it("Product name cannot be empty", async function () {
      await expect(
        supplyChain.connect(manufacturer).registerProduct("", "Some desc")
      ).to.be.revertedWith("MHZ: product name cannot be empty");
    });

    it("Product gets correct initial data", async function () {
      await supplyChain
        .connect(manufacturer)
        .registerProduct("Gadget X", "A cool gadget");

      const p = await supplyChain.getProduct(1);
      expect(p.id).to.equal(1);
      expect(p.name).to.equal("Gadget X");
      expect(p.description).to.equal("A cool gadget");
      expect(p.currentOwner).to.equal(manufacturer.address);
      expect(p.status).to.equal(Status.Manufactured);
    });
  });

  // ── Full Transfer Flow ──────────────────────────────────────────────────────
  describe("Transfer Flow", function () {
    let productId;

    beforeEach(async function () {
      const tx = await supplyChain
        .connect(manufacturer)
        .registerProduct("Product Z", "Supply chain product");
      await tx.wait();
      productId = 1;
    });

    it("Manufacturer can transfer to Distributor", async function () {
      await expect(
        supplyChain
          .connect(manufacturer)
          .transferToDistributor(productId, distributor.address)
      )
        .to.emit(supplyChain, "ProductTransferred")
        .withArgs(
          productId,
          manufacturer.address,
          distributor.address,
          Status.InTransit,
          await latestTimestamp()
        );

      const p = await supplyChain.getProduct(productId);
      expect(p.currentOwner).to.equal(distributor.address);
      expect(p.status).to.equal(Status.InTransit);
    });

    it("Distributor can transfer to Retailer", async function () {
      await supplyChain
        .connect(manufacturer)
        .transferToDistributor(productId, distributor.address);

      await expect(
        supplyChain
          .connect(distributor)
          .transferToRetailer(productId, retailer.address)
      )
        .to.emit(supplyChain, "ProductTransferred")
        .withArgs(
          productId,
          distributor.address,
          retailer.address,
          Status.AtRetailer,
          await latestTimestamp()
        );

      const p = await supplyChain.getProduct(productId);
      expect(p.currentOwner).to.equal(retailer.address);
      expect(p.status).to.equal(Status.AtRetailer);
    });

    it("Retailer can transfer to Customer (Delivered)", async function () {
      await supplyChain
        .connect(manufacturer)
        .transferToDistributor(productId, distributor.address);
      await supplyChain
        .connect(distributor)
        .transferToRetailer(productId, retailer.address);

      await expect(
        supplyChain
          .connect(retailer)
          .transferToCustomer(productId, customer.address)
      )
        .to.emit(supplyChain, "ProductTransferred")
        .withArgs(
          productId,
          retailer.address,
          customer.address,
          Status.Delivered,
          await latestTimestamp()
        );

      const p = await supplyChain.getProduct(productId);
      expect(p.currentOwner).to.equal(customer.address);
      expect(p.status).to.equal(Status.Delivered);
    });

    it("Cannot skip a transfer step", async function () {
      // Manufacturer tries to transfer directly to Retailer
      await expect(
        supplyChain
          .connect(manufacturer)
          .transferToDistributor(productId, retailer.address)
      ).to.be.revertedWith("MHZ: target is not a Distributor");
    });

    it("Non-owner cannot transfer product", async function () {
      await expect(
        supplyChain
          .connect(stranger)
          .transferToDistributor(productId, distributor.address)
      ).to.be.revertedWith("MHZ: caller does not have the required role");
    });
  });

  // ── Audit Trail ─────────────────────────────────────────────────────────────
  describe("Product History (Audit Trail)", function () {
    it("Records full history across all transfers", async function () {
      await supplyChain
        .connect(manufacturer)
        .registerProduct("Audit Item", "Trace me");
      await supplyChain
        .connect(manufacturer)
        .transferToDistributor(1, distributor.address);
      await supplyChain
        .connect(distributor)
        .transferToRetailer(1, retailer.address);
      await supplyChain
        .connect(retailer)
        .transferToCustomer(1, customer.address);

      const history = await supplyChain.getProductHistory(1);
      expect(history.length).to.equal(4);
      expect(history[0].status).to.equal(Status.Manufactured);
      expect(history[1].status).to.equal(Status.InTransit);
      expect(history[2].status).to.equal(Status.AtRetailer);
      expect(history[3].status).to.equal(Status.Delivered);
      expect(history[3].owner).to.equal(customer.address);
    });
  });
});

// ── Helper ───────────────────────────────────────────────────────────────────
async function latestTimestamp() {
  const block = await ethers.provider.getBlock("latest");
  return block.timestamp;
}
