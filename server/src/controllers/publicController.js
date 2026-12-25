import { calculateIncomeTax } from '../engines/incomeTaxEngine.js';
import { calculateFreelancerTax } from '../engines/freelancerTaxEngine.js';
import { calculateBusinessPresumptiveTax } from '../engines/businessTaxEngine.js';
import { calculateGstLine } from '../engines/gstEngine.js';
import { calculateAdvanceTaxSchedule } from '../engines/advanceTaxEngine.js';
import { computeStatutoryItcOffset } from '../engines/itcEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

export function publicCalculateIncomeTax(req, res, next) {
  try {
    const calculation = calculateIncomeTax(req.body || {});
    res.status(200).json({ success: true, calculation });
  } catch (error) {
    next(error);
  }
}

export function publicCalculateFreelancer(req, res, next) {
  try {
    const result = calculateFreelancerTax(req.body || {});
    res.status(200).json({ success: true, result });
  } catch (error) {
    next(error);
  }
}

export function publicCalculateBusinessTax(req, res, next) {
  try {
    const result = calculateBusinessPresumptiveTax(req.body || {});
    res.status(200).json({ success: true, result });
  } catch (error) {
    next(error);
  }
}

export function publicCalculateGst(req, res, next) {
  try {
    const breakdown = calculateGstLine(req.body || {});
    res.status(200).json({ success: true, breakdown });
  } catch (error) {
    next(error);
  }
}

export function publicCalculateItcOffset(req, res, next) {
  try {
    const b = req.body || {};
    const offset = computeStatutoryItcOffset({
      outputIgstPaise: b.outputIgstPaise ?? toPaise(b.outputIgst || 0),
      outputCgstPaise: b.outputCgstPaise ?? toPaise(b.outputCgst || 0),
      outputSgstPaise: b.outputSgstPaise ?? toPaise(b.outputSgst || 0),
      availableIgstItcPaise: b.inputIgstPaise ?? b.availableIgstItcPaise ?? toPaise(b.inputIgst || 0),
      availableCgstItcPaise: b.inputCgstPaise ?? b.availableCgstItcPaise ?? toPaise(b.inputCgst || 0),
      availableSgstItcPaise: b.inputSgstPaise ?? b.availableSgstItcPaise ?? toPaise(b.inputSgst || 0),
    });

    res.status(200).json({
      success: true,
      ledger: {
        ...offset,
        outputIgstPaise: offset.outputTaxPaise.igst,
        outputCgstPaise: offset.outputTaxPaise.cgst,
        outputSgstPaise: offset.outputTaxPaise.sgst,
        inputIgstPaise: offset.eligibleItcPaise.igst,
        inputCgstPaise: offset.eligibleItcPaise.cgst,
        inputSgstPaise: offset.eligibleItcPaise.sgst,
        cashPayableIgstPaise: offset.netCashPayablePaise.igst,
        cashPayableCgstPaise: offset.netCashPayablePaise.cgst,
        cashPayableSgstPaise: offset.netCashPayablePaise.sgst,
        totalCashPayablePaise: offset.netCashPayablePaise.total,
        remainingItcPaise: offset.remainingItcPaise.total,
        remainingItcBreakdownPaise: offset.remainingItcPaise,
      },
    });
  } catch (error) {
    next(error);
  }
}

export function publicCalculateAdvanceTax(req, res, next) {
  try {
    const schedule = calculateAdvanceTaxSchedule(req.body || {});
    res.status(200).json({ success: true, schedule });
  } catch (error) {
    next(error);
  }
}
