import { Router } from "express";
import pool from "../db/pool";
import { LoreCodex } from "./loreCodex";

const tellerRouter = Router();

// GET /burg/:id
tellerRouter.get("/burg/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid burg id" });
  }
  const limit = Math.max(1, Math.min(500, Math.floor(Number(req.query.limit) || 200)));

  try {
    const burgRes = await pool.query(`SELECT * FROM sim_burg_economy WHERE burg_id = $1`, [id]);
    const burg = burgRes.rows[0];

    if (!burg) {
      return res.status(404).json({ error: "Burg not found" });
    }

    const inventoryRes = await pool.query(`SELECT complex_inventory FROM sim_industrial_stockpiles WHERE burg_id = $1`, [id]);
    const complex_inventory = inventoryRes.rows[0]?.complex_inventory || null;

    const historyRes = await pool.query(
      `SELECT tick, tier, lore_date, burg_id, faction_id, type, message FROM sim_events WHERE burg_id = $1 ORDER BY id DESC LIMIT $2`,
      [id, limit]
    );
    const history = historyRes.rows;

    let species_demographics = {};
    let military_forces = {};
    let parsed_inventory = {};

    try {
      if (burg.species_demographics) species_demographics = typeof burg.species_demographics === "string" ? JSON.parse(burg.species_demographics) : burg.species_demographics;
      if (burg.military_forces) military_forces = typeof burg.military_forces === "string" ? JSON.parse(burg.military_forces) : burg.military_forces;
      if (complex_inventory) parsed_inventory = typeof complex_inventory === "string" ? JSON.parse(complex_inventory) : complex_inventory;
    } catch (e) {
      console.warn(`Failed to parse JSON for burg ${id}`);
    }

    const enriched = {
      ...burg,
      species_demographics,
      military_forces,
      complex_inventory: parsed_inventory,
      history,
      lore: LoreCodex
    };

    res.json(enriched);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /map/ground/:cell_id
tellerRouter.get("/map/ground/:cell_id", async (req, res) => {
  const cell_id = Number(req.params.cell_id);
  if (!Number.isInteger(cell_id) || cell_id <= 0) {
    return res.status(400).json({ error: "Invalid cell_id" });
  }
  try {
    const [
      terrainRes,
      burgRes,
      infraRes,
      agentsRes,
      outlawsRes
    ] = await Promise.all([
      pool.query(`SELECT * FROM sim_cells WHERE id = $1`, [cell_id]),
      pool.query(`SELECT * FROM sim_burg_economy WHERE cell_id = $1`, [cell_id]),
      pool.query(`SELECT * FROM sim_infrastructure WHERE cell_id = $1`, [cell_id]),
      pool.query(`SELECT * FROM sim_agents WHERE location_cell_id = $1`, [cell_id]),
      pool.query(`SELECT * FROM sim_outlaw_factions WHERE origin_cell_id = $1`, [cell_id])
    ]);

    const terrain = terrainRes.rows[0] || null;
    const burg = burgRes.rows[0] || null;
    const infrastructure = infraRes.rows;
    const agents = agentsRes.rows;
    const outlaws = outlawsRes.rows;

    let paragons = [];
    if (burg && burg.burg_id) {
      const paragonsRes = await pool.query(`SELECT * FROM sim_paragons WHERE burg_id = $1`, [burg.burg_id]);
      paragons = paragonsRes.rows;
    }

    res.json({
      terrain,
      burg,
      infrastructure,
      agents,
      outlaws,
      paragons
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /history
tellerRouter.get("/history", async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(500, Math.floor(Number(req.query.limit) || 200)));
    const eventsRes = await pool.query(`SELECT tick, tier, lore_date, burg_id, faction_id, type, message FROM sim_events WHERE tier = 'MAJOR' ORDER BY id DESC LIMIT $1`, [limit]);
    res.json(eventsRes.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /rumors
tellerRouter.get("/rumors", async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(500, Math.floor(Number(req.query.limit) || 200)));
    const eventsRes = await pool.query(`SELECT tick, tier, lore_date, burg_id, faction_id, type, message FROM sim_events WHERE tier = 'MINOR' ORDER BY id DESC LIMIT $1`, [limit]);
    res.json(eventsRes.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default tellerRouter;
