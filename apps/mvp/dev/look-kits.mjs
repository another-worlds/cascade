// The files of the samples (models/make_look.py) for dev/look-bench.mjs.
import roomsParts from '../models/look-rooms_parts.bin';
import roomsLight from '../models/look-rooms_light.webp';
import roomsHead from '../models/look-rooms_parts.json';
import roomsExtra from '../models/look_rooms.json';
import legParts from '../models/look-leg_parts.bin';
import legLight from '../models/look-leg_light.webp';
import legHead from '../models/look-leg_parts.json';
import legExtra from '../models/look_leg.json';
import berthParts from '../models/look-berth_parts.bin';
import berthLight from '../models/look-berth_light.webp';
import berthHead from '../models/look-berth_parts.json';
import berthExtra from '../models/look_berth.json';
import trainParts from '../models/look-train_parts.bin';
import trainLight from '../models/look-train_light.webp';
import trainHead from '../models/look-train_parts.json';
import trainExtra from '../models/look_train.json';
import spineParts from '../models/look-spine_parts.bin';
import spineLight from '../models/look-spine_light.webp';
import spineHead from '../models/look-spine_parts.json';
import spineExtra from '../models/look_spine.json';
import portParts from '../models/look-port_parts.bin';
import portLight from '../models/look-port_light.webp';
import portHead from '../models/look-port_parts.json';
import portExtra from '../models/look_port.json';
import raftParts from '../models/look-raft_parts.bin';
import raftLight from '../models/look-raft_light.webp';
import raftHead from '../models/look-raft_parts.json';
import raftExtra from '../models/look_raft.json';
import bargeParts from '../models/look-barge_parts.bin';
import bargeLight from '../models/look-barge_light.webp';
import bargeHead from '../models/look-barge_parts.json';
import bargeExtra from '../models/look_barge.json';
import gateParts from '../models/look-gate_parts.bin';
import gateLight from '../models/look-gate_light.webp';
import gateHead from '../models/look-gate_parts.json';
import gateExtra from '../models/look_gate.json';
import finParts from '../models/look-fin_parts.bin';
import finLight from '../models/look-fin_light.webp';
import finHead from '../models/look-fin_parts.json';
import finExtra from '../models/look_fin.json';
import quayParts from '../models/look-quay_parts.bin';
import quayLight from '../models/look-quay_light.webp';
import quayHead from '../models/look-quay_parts.json';
import quayExtra from '../models/look_quay.json';
import stepsParts from '../models/look-steps_parts.bin';
import stepsLight from '../models/look-steps_light.webp';
import stepsHead from '../models/look-steps_parts.json';
import stepsExtra from '../models/look_steps.json';

export const LOOK = {
  rooms: {files: [roomsParts, roomsLight, roomsHead], extra: roomsExtra},
  leg: {files: [legParts, legLight, legHead], extra: legExtra},
  berth: {files: [berthParts, berthLight, berthHead], extra: berthExtra},
  train: {files: [trainParts, trainLight, trainHead], extra: trainExtra},
  spine: {files: [spineParts, spineLight, spineHead], extra: spineExtra},
  port: {files: [portParts, portLight, portHead], extra: portExtra},
  raft: {files: [raftParts, raftLight, raftHead], extra: raftExtra},
  barge: {files: [bargeParts, bargeLight, bargeHead], extra: bargeExtra},
  gate: {files: [gateParts, gateLight, gateHead], extra: gateExtra},
  fin: {files: [finParts, finLight, finHead], extra: finExtra},
  quay: {files: [quayParts, quayLight, quayHead], extra: quayExtra},
  steps: {files: [stepsParts, stepsLight, stepsHead], extra: stepsExtra},
};
