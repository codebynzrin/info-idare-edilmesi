'use strict';

const mongoose = require('mongoose');

/**
 * İstifadəçinin (müştərinin) sistemə daxil etdiyi məlumat qeydi.
 * Hər qeyd mütləq bir istifadəçiyə aiddir — istifadəçilər yalnız öz
 * qeydlərini görə və idarə edə bilər.
 */
const customerRecordSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Qeydin sahibi tələb olunur.'],
      index: true,
    },
    firstName: {
      type: String,
      required: [true, 'Ad tələb olunur.'],
      trim: true,
      maxlength: [50, 'Ad 50 simvoldan çox ola bilməz.'],
    },
    lastName: {
      type: String,
      required: [true, 'Soyad tələb olunur.'],
      trim: true,
      maxlength: [50, 'Soyad 50 simvoldan çox ola bilməz.'],
    },
    email: {
      type: String,
      required: [true, 'E-poçt tələb olunur.'],
      lowercase: true,
      trim: true,
      maxlength: [120, 'E-poçt 120 simvoldan çox ola bilməz.'],
    },
    phone: {
      type: String,
      required: [true, 'Telefon nömrəsi tələb olunur.'],
      trim: true,
      maxlength: [30, 'Telefon nömrəsi 30 simvoldan çox ola bilməz.'],
    },
    address: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Ünvan 200 simvoldan çox ola bilməz.'],
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Əlavə məlumat 500 simvoldan çox ola bilməz.'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Panel siyahısı üçün: istifadəçinin qeydləri, ən yenisi birinci.
customerRecordSchema.index({ owner: 1, updatedAt: -1 });

customerRecordSchema.methods.toClientJSON = function toClientJSON() {
  return {
    id: this._id.toString(),
    firstName: this.firstName,
    lastName: this.lastName,
    fullName: `${this.firstName} ${this.lastName}`.trim(),
    email: this.email,
    phone: this.phone,
    address: this.address,
    note: this.note,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('CustomerRecord', customerRecordSchema);
