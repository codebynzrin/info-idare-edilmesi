'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, 'Ad tələb olunur.'],
      trim: true,
      minlength: [2, 'Ad ən azı 2 simvol olmalıdır.'],
      maxlength: [50, 'Ad 50 simvoldan çox ola bilməz.'],
    },
    lastName: {
      type: String,
      required: [true, 'Soyad tələb olunur.'],
      trim: true,
      minlength: [2, 'Soyad ən azı 2 simvol olmalıdır.'],
      maxlength: [50, 'Soyad 50 simvoldan çox ola bilməz.'],
    },
    email: {
      type: String,
      required: [true, 'E-poçt tələb olunur.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [120, 'E-poçt 120 simvoldan çox ola bilməz.'],
    },
    phone: {
      type: String,
      required: [true, 'Telefon nömrəsi tələb olunur.'],
      unique: true,
      trim: true,
      match: [/^\+994(10|12|18|20|22|26|36|40|44|50|51|55|60|70|77|99)\d{7}$/, 'Telefon nömrəsi düzgün deyil.'],
    },
    password: {
      type: String,
      required: [true, 'Şifrə tələb olunur.'],
      minlength: [8, 'Şifrə ən azı 8 simvol olmalıdır.'],
      select: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.virtual('fullName').get(function fullName() {
  return `${this.firstName} ${this.lastName}`.trim();
});

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }

  try {
    this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
    return next();
  } catch (error) {
    return next(error);
  }
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    firstName: this.firstName,
    lastName: this.lastName,
    fullName: `${this.firstName} ${this.lastName}`.trim(),
    email: this.email,
    phone: this.phone,
    createdAt: this.createdAt,
    lastLoginAt: this.lastLoginAt,
  };
};

userSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret._id;
    delete ret.id;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
